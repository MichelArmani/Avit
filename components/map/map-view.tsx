'use client'

import 'leaflet/dist/leaflet.css'
import 'maplibre-gl/dist/maplibre-gl.css'

import { Loader2, LocateFixed } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { MAP_PROVIDER, MAP_STYLE_URL, MAP_TILES_URL, DEFAULT_CENTER } from '@/lib/config'
import { appConfig } from '@/config/app.config'
import type { GeoPoint } from '@/lib/types'
import { cn } from '@/lib/utils'

interface MapViewProps {
  origin?: GeoPoint | null
  destination?: GeoPoint | null
  driverLocation?: GeoPoint | null
  currentLocation?: GeoPoint | null
  nearbyDrivers?: GeoPoint[]
  route?: number[][] | null
  isPicking?: boolean
  onPick?: (point: GeoPoint) => void
  follow?: GeoPoint | null
  onLocate?: () => void
  locating?: boolean
  className?: string
  paddingBottom?: number
  showRoute?: boolean
  attributionClassName?: string
}

const ROUTE_COLOR = '#C8F76C'

const MARKER_HTML: Record<string, string> = {
  pickup: `<div style="transform: translateY(-2px);"><svg width="34" height="42" viewBox="0 0 34 42" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M17 41C17 41 32 26.5 32 15.8C32 7.6 25.3 1 17 1C8.7 1 2 7.6 2 15.8C2 26.5 17 41 17 41Z" fill="#C8F76C" stroke="#060907" stroke-width="2.5"/><circle cx="17" cy="15.5" r="5.2" fill="#060907"/></svg></div>`,
  dropoff: `<div style="transform: translateY(-2px);"><svg width="34" height="42" viewBox="0 0 34 42" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M17 41C17 41 32 26.5 32 15.8C32 7.6 25.3 1 17 1C8.7 1 2 7.6 2 15.8C2 26.5 17 41 17 41Z" fill="#0F1612" stroke="#C8F76C" stroke-width="2.5"/><rect x="11" y="10" width="12" height="12" rx="3.5" fill="#C8F76C"/></svg></div>`,
  user: `<div style="position: relative; width: 44px; height: 44px;"><div style="position:absolute; inset:0; border-radius:999px; background: radial-gradient(circle, rgba(108,190,255,0.28) 0%, rgba(108,190,255,0) 68%);"></div><div style="position:absolute; left:50%; top:50%; width:18px; height:18px; margin:-9px 0 0 -9px; border-radius:999px; background:#6CBEFF; border:3px solid #F3F7F1; box-shadow:0 4px 14px rgba(0,0,0,0.45);"></div></div>`,
  driver: `<div style="position:relative; width:52px; height:52px;"><div style="position:absolute; inset:-4px; border-radius:18px; border:1px solid rgba(200,247,108,0.35); animation: avit-pulse 2.8s ease-out infinite;"></div><div style="position:absolute; inset:0; border-radius:16px; background:#0F1612; border:1.5px solid rgba(200,247,108,0.55); box-shadow:0 8px 22px rgba(0,0,0,0.55); display:flex; align-items:center; justify-content:center;"><img src="/images/marker/car_top_96.png" alt="" width="38" height="30" style="object-fit:contain;"/></div></div>`,
  nearby: `<div style="width:26px; height:26px; border-radius:999px; background:rgba(15,22,18,0.92); border:1px solid rgba(200,247,108,0.45); display:flex; align-items:center; justify-content:center; box-shadow:0 4px 12px rgba(0,0,0,0.4);"><img src="/images/marker/car_top_48.png" alt="" width="17" height="13" style="object-fit:contain;"/></div>`,
}

interface UnifiedMap {
  setCenter(lat: number, lng: number, zoom?: number): void
  fit(points: GeoPoint[], paddingBottom: number): void
  setMarker(key: string, point: GeoPoint | null, anchor: 'center' | 'bottom'): void
  setNearby(points: GeoPoint[]): void
  setRoute(coordinates: [number, number][]): void
  resize(): void
  destroy(): void
}

async function createMap(
  container: HTMLElement,
  initial: GeoPoint,
  onClick: (point: GeoPoint) => void,
): Promise<UnifiedMap> {
  if (MAP_PROVIDER === 'google') return createGoogleMap(container, initial, onClick)
  if (MAP_PROVIDER === 'maplibre') return createMapLibreMap(container, initial, onClick)
  return createLeafletMap(container, initial, onClick)
}

function buildMarkerElement(html: string): HTMLElement {
  const element = document.createElement('div')
  element.className = 'map-pin'
  element.style.pointerEvents = 'none'
  element.innerHTML = html
  return element
}

async function createLeafletMap(
  container: HTMLElement,
  initial: GeoPoint,
  onClick: (point: GeoPoint) => void,
): Promise<UnifiedMap> {
  const L = await import('leaflet')
  const map = L.map(container, {
    center: [initial.lat, initial.lng],
    zoom: appConfig.map.defaultZoom,
    minZoom: appConfig.map.minZoom,
    maxZoom: appConfig.map.maxZoom,
    zoomControl: false,
    attributionControl: false,
    preferCanvas: true,
  })
  L.tileLayer(MAP_TILES_URL, {
    maxZoom: appConfig.map.maxZoom,
    attribution: appConfig.map.tileAttribution,
    crossOrigin: true,
  }).addTo(map)

  const markers: Record<string, import('leaflet').Marker> = {}
  let nearby: import('leaflet').Marker[] = []
  let routeLine: import('leaflet').Polyline | null = null

  map.on('click', (event) => onClick({ lat: event.latlng.lat, lng: event.latlng.lng }))

  const toIcon = (key: string, anchor: 'center' | 'bottom') =>
    L.divIcon({
      html: MARKER_HTML[key],
      className: '',
      iconSize: [44, 44],
      iconAnchor: anchor === 'bottom' ? [22, 42] : [22, 22],
    })

  return {
    setCenter(lat, lng, zoom) {
      map.setView([lat, lng], zoom ?? map.getZoom(), { animate: true })
    },
    fit(points, paddingBottom) {
      if (points.length === 0) return
      if (points.length === 1) {
        map.setView([points[0].lat, points[0].lng], 15, { animate: true })
        return
      }
      const bounds = L.latLngBounds(points.map((point) => [point.lat, point.lng] as [number, number]))
      map.fitBounds(bounds, {
        paddingTopLeft: [44, 90],
        paddingBottomRight: [44, paddingBottom],
        maxZoom: 16,
        animate: true,
      })
    },
    setMarker(key, point, anchor) {
      const html = MARKER_HTML[key]
      if (!point || !html) {
        markers[key]?.remove()
        delete markers[key]
        return
      }
      if (markers[key]) {
        markers[key].setLatLng([point.lat, point.lng])
        return
      }
      markers[key] = L.marker([point.lat, point.lng], { icon: toIcon(key, anchor), interactive: false }).addTo(map)
    },
    setNearby(points) {
      nearby.forEach((marker) => marker.remove())
      nearby = points.slice(0, appConfig.map.showNearbyDrivers).map((point) =>
        L.marker([point.lat, point.lng], { icon: toIcon('nearby', 'center'), interactive: false }).addTo(map),
      )
    },
    setRoute(coordinates) {
      if (routeLine) {
        routeLine.remove()
        routeLine = null
      }
      if (coordinates.length < 2) return
      routeLine = L.polyline(
        coordinates.map(([lng, lat]) => [lat, lng] as [number, number]),
        { color: ROUTE_COLOR, weight: 5, opacity: 0.95, lineJoin: 'round', lineCap: 'round' },
      ).addTo(map)
    },
    resize() {
      map.invalidateSize()
    },
    destroy() {
      Object.values(markers).forEach((marker) => marker.remove())
      nearby.forEach((marker) => marker.remove())
      routeLine?.remove()
      map.remove()
    },
  }
}

async function createMapLibreMap(
  container: HTMLElement,
  initial: GeoPoint,
  onClick: (point: GeoPoint) => void,
): Promise<UnifiedMap> {
  const maplibre = await import('maplibre-gl')
  const rasterStyle: import('maplibre-gl').StyleSpecification = {
    version: 8,
    sources: {
      osm: {
        type: 'raster',
        tiles: [MAP_TILES_URL],
        tileSize: 256,
        attribution: appConfig.map.tileAttribution,
        maxzoom: appConfig.map.maxZoom,
      },
    },
    layers: [
      {
        id: 'osm',
        type: 'raster',
        source: 'osm',
        paint: {
          'raster-brightness-max': 0.58,
          'raster-brightness-min': 0.02,
          'raster-saturation': -0.55,
          'raster-contrast': -0.04,
        },
      },
    ],
  }

  const map = new maplibre.Map({
    container,
    style: MAP_STYLE_URL || rasterStyle,
    center: [initial.lng, initial.lat],
    zoom: appConfig.map.defaultZoom,
    minZoom: appConfig.map.minZoom,
    maxZoom: appConfig.map.maxZoom,
    bearing: 0,
    pitch: 0,
    attributionControl: false,
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
  })

  let ready = false
  const pending: Array<() => void> = []
  const run = (fn: () => void) => (ready ? fn() : pending.push(fn))

  map.on('load', () => {
    ready = true
    pending.splice(0).forEach((fn) => fn())
  })
  map.on('click', (event) => onClick({ lat: event.lngLat.lat, lng: event.lngLat.lng }))

  const markers: Record<string, import('maplibre-gl').Marker> = {}
  let nearby: import('maplibre-gl').Marker[] = []
  let routeSignature = ''

  return {
    setCenter(lat, lng, zoom) {
      map.easeTo({ center: [lng, lat], zoom: zoom ?? map.getZoom(), duration: 900 })
    },
    fit(points, paddingBottom) {
      if (points.length === 0) return
      if (points.length === 1) {
        map.easeTo({ center: [points[0].lng, points[0].lat], zoom: 15, duration: 700 })
        return
      }
      let minLat = points[0].lat
      let maxLat = points[0].lat
      let minLng = points[0].lng
      let maxLng = points[0].lng
      points.forEach((point) => {
        minLat = Math.min(minLat, point.lat)
        maxLat = Math.max(maxLat, point.lat)
        minLng = Math.min(minLng, point.lng)
        maxLng = Math.max(maxLng, point.lng)
      })
      map.fitBounds(
        [
          [minLng, minLat],
          [maxLng, maxLat],
        ],
        { padding: { top: 90, bottom: paddingBottom, left: 44, right: 44 }, duration: 750, maxZoom: 16 },
      )
    },
    setMarker(key, point, anchor) {
      const html = MARKER_HTML[key]
      if (!point || !html) {
        markers[key]?.remove()
        delete markers[key]
        return
      }
      if (markers[key]) {
        markers[key].setLngLat([point.lng, point.lat])
        return
      }
      markers[key] = new maplibre.Marker({ element: buildMarkerElement(html), anchor })
        .setLngLat([point.lng, point.lat])
        .addTo(map)
    },
    setNearby(points) {
      nearby.forEach((marker) => marker.remove())
      nearby = points.slice(0, appConfig.map.showNearbyDrivers).map((point) =>
        new maplibre.Marker({ element: buildMarkerElement(MARKER_HTML.nearby), anchor: 'center' })
          .setLngLat([point.lng, point.lat])
          .addTo(map),
      )
    },
    setRoute(coordinates) {
      const signature = coordinates.length ? `${coordinates.length}:${coordinates[0]?.join(',')}` : 'none'
      if (signature === routeSignature) return
      routeSignature = signature
      run(() => {
        if (map.getLayer('route-line')) map.removeLayer('route-line')
        if (map.getLayer('route-glow')) map.removeLayer('route-glow')
        if (map.getSource('route')) map.removeSource('route')
        if (coordinates.length < 2) return
        map.addSource('route', {
          type: 'geojson',
          data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates } },
        })
        map.addLayer({
          id: 'route-glow',
          type: 'line',
          source: 'route',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: { 'line-color': ROUTE_COLOR, 'line-width': 13, 'line-opacity': 0.16, 'line-blur': 9 },
        })
        map.addLayer({
          id: 'route-line',
          type: 'line',
          source: 'route',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: { 'line-color': ROUTE_COLOR, 'line-width': 5, 'line-opacity': 0.95 },
        })
      })
    },
    resize() {
      map.resize()
    },
    destroy() {
      Object.values(markers).forEach((marker) => marker.remove())
      nearby.forEach((marker) => marker.remove())
      map.remove()
    },
  }
}

let googleLoader: Promise<typeof google> | null = null

function loadGoogleMaps(apiKey: string): Promise<typeof google> {
  if (typeof window === 'undefined') return Promise.reject(new Error('Sin ventana'))
  const existing = (window as unknown as { google?: typeof google }).google
  if (existing?.maps) return Promise.resolve(existing)
  if (googleLoader) return googleLoader
  googleLoader = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places&language=${appConfig.map.language}&region=${appConfig.map.region}&loading=async`
    script.async = true
    script.defer = true
    script.onload = () => {
      const loaded = (window as unknown as { google?: typeof google }).google
      if (loaded?.maps) resolve(loaded)
      else reject(new Error('Google Maps no se inicializó'))
    }
    script.onerror = () => reject(new Error('No se pudo cargar Google Maps'))
    document.head.appendChild(script)
  })
  return googleLoader
}

async function createGoogleMap(
  container: HTMLElement,
  initial: GeoPoint,
  onClick: (point: GeoPoint) => void,
): Promise<UnifiedMap> {
  const apiKey = appConfig.apiKeys.googleMaps
  if (!apiKey) throw new Error('Falta apiKeys.googleMaps')
  const googleMaps = await loadGoogleMaps(apiKey)

  const map = new googleMaps.maps.Map(container, {
    center: { lat: initial.lat, lng: initial.lng },
    zoom: appConfig.map.defaultZoom,
    minZoom: appConfig.map.minZoom,
    maxZoom: appConfig.map.maxZoom,
    disableDefaultUI: true,
    gestureHandling: 'greedy',
    clickableIcons: false,
    backgroundColor: '#0A0F0C',
    styles: appConfig.map.darkMode ? GOOGLE_DARK_STYLE : undefined,
    // La restricción por país solo existe en la versión web de la API de Google.
    ...(appConfig.map.countryRestriction
      ? ({ restriction: { country: appConfig.map.countryRestriction } } as unknown as google.maps.MapOptions)
      : {}),
  })

  const markers: Record<string, google.maps.Marker> = {}
  const nearby: google.maps.Marker[] = []
  let routeLine: google.maps.Polyline | null = null

  map.addListener('click', (event: google.maps.MapMouseEvent) => {
    const position = event.latLng
    if (position) onClick({ lat: position.lat(), lng: position.lng() })
  })

  const buildIcon = (key: string) => {
    const markup = MARKER_HTML[key] ?? ''
    return {
      url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44">${markup.replace(/<div[^>]*>|<\/div>/g, '')}</svg>`,
      )}`,
      scaledSize: new googleMaps.maps.Size(44, 44),
      anchor: new googleMaps.maps.Point(22, key === 'user' || key === 'nearby' ? 22 : 42),
    }
  }

  return {
    setCenter(lat, lng, zoom) {
      map.setCenter({ lat, lng })
      if (zoom) map.setZoom(zoom)
    },
    fit(points, paddingBottom) {
      if (points.length === 0) return
      if (points.length === 1) {
        map.setCenter(points[0])
        map.setZoom(15)
        return
      }
      const bounds = new googleMaps.maps.LatLngBounds()
      points.forEach((point) => bounds.extend(point))
      map.fitBounds(bounds, { top: 90, bottom: paddingBottom, left: 44, right: 44 })
      googleMaps.maps.event.addListenerOnce(map, 'idle', () => {
        const current = map.getZoom()
        if (current && current > 16) map.setZoom(16)
      })
    },
    setMarker(key, point) {
      if (!point) {
        markers[key]?.setMap(null)
        delete markers[key]
        return
      }
      if (markers[key]) {
        markers[key].setPosition(point)
        return
      }
      markers[key] = new googleMaps.maps.Marker({
        map,
        position: point,
        icon: buildIcon(key),
        clickable: false,
        zIndex: key === 'driver' ? 5 : 4,
      })
    },
    setNearby(points) {
      nearby.splice(0).forEach((marker) => marker.setMap(null))
      points.slice(0, appConfig.map.showNearbyDrivers).forEach((point) => {
        nearby.push(new googleMaps.maps.Marker({ map, position: point, icon: buildIcon('nearby'), clickable: false }))
      })
    },
    setRoute(coordinates) {
      routeLine?.setMap(null)
      routeLine = null
      if (coordinates.length < 2) return
      routeLine = new googleMaps.maps.Polyline({
        map,
        path: coordinates.map(([lng, lat]) => ({ lat, lng })),
        strokeColor: ROUTE_COLOR,
        strokeOpacity: 0.95,
        strokeWeight: 5,
      })
    },
    resize() {
      googleMaps.maps.event.trigger(map, 'resize')
    },
    destroy() {
      Object.values(markers).forEach((marker) => marker.setMap(null))
      nearby.forEach((marker) => marker.setMap(null))
      routeLine?.setMap(null)
    },
  }
}

const GOOGLE_DARK_STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#0A0F0C' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#7C8A80' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#060907' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#1A241D' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#0F1612' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0B1A20' }] },
  { featureType: 'poi', elementType: 'geometry', stylers: [{ color: '#111A14' }] },
  { featureType: 'transit', elementType: 'geometry', stylers: [{ color: '#121B15' }] },
]

export function MapView({
  origin,
  destination,
  driverLocation,
  currentLocation,
  nearbyDrivers,
  route,
  isPicking = false,
  onPick,
  follow,
  onLocate,
  locating = false,
  className,
  paddingBottom = appConfig.map.paddingBottomPx,
  showRoute = true,
  attributionClassName = 'bottom-8 left-3',
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<UnifiedMap | null>(null)
  const readyRef = useRef(false)
  const boundsSignature = useRef('')
  const [ready, setReady] = useState(false)
  const [bootFailed, setBootFailed] = useState(false)

  const propsRef = useRef({
    origin,
    destination,
    currentLocation,
    follow,
    paddingBottom,
    isPicking,
    onPick,
    route,
    showRoute,
  })
  propsRef.current = { origin, destination, currentLocation, follow, paddingBottom, isPicking, onPick, route, showRoute }

  const syncMarkers = useCallback(() => {
    const map = mapRef.current
    if (!map) return
    map.setMarker('user', appConfig.map.showUserLocation ? currentLocation ?? null : null, 'center')
    map.setMarker('pickup', origin ?? null, 'bottom')
    map.setMarker('dropoff', destination ?? null, 'bottom')
    map.setMarker('driver', driverLocation ?? null, 'center')
    map.setNearby(nearbyDrivers ?? [])
  }, [currentLocation, destination, driverLocation, nearbyDrivers, origin])

  const syncRoute = useCallback(() => {
    const map = mapRef.current
    if (!map) return
    const coordinates =
      propsRef.current.showRoute && Array.isArray(propsRef.current.route)
        ? propsRef.current.route.map(([lat, lng]) => [lng, lat] as [number, number])
        : []
    map.setRoute(coordinates)
  }, [])

  const fitCamera = useCallback(() => {
    const map = mapRef.current
    if (!map) return
    const {
      origin: start,
      destination: end,
      currentLocation: current,
      follow: followed,
      paddingBottom: padding,
      route: geometry,
    } = propsRef.current
    if (followed) return
    const points: GeoPoint[] = []
    if (Array.isArray(geometry) && geometry.length > 0) {
      geometry.forEach(([lat, lng]) => {
        if (Number.isFinite(lat) && Number.isFinite(lng)) points.push({ lat, lng })
      })
    }
    if (start) points.push(start)
    if (end) points.push(end)
    if (current && points.length === 0) points.push(current)
    if (points.length === 0) return

    const signature = points
      .map((point) => `${point.lat.toFixed(4)},${point.lng.toFixed(4)}`)
      .sort()
      .join('|')
    if (boundsSignature.current === signature) return
    boundsSignature.current = signature
    map.fit(points, padding)
  }, [])

  const syncRef = useRef({ syncMarkers, syncRoute, fitCamera })
  useEffect(() => {
    syncRef.current = { syncMarkers, syncRoute, fitCamera }
  }, [syncMarkers, syncRoute, fitCamera])

  useEffect(() => {
    let disposed = false
    let resizeObserver: ResizeObserver | null = null

    const boot = async () => {
      if (!containerRef.current) return
      try {
        const initial = propsRef.current.currentLocation ?? propsRef.current.follow ?? DEFAULT_CENTER
        const map = await createMap(containerRef.current, initial, (point) => {
          if (propsRef.current.isPicking) propsRef.current.onPick?.(point)
        })
        if (disposed) {
          map.destroy()
          return
        }
        mapRef.current = map
        readyRef.current = true
        setReady(true)
        syncRef.current.syncMarkers()
        syncRef.current.syncRoute()
        syncRef.current.fitCamera()
        resizeObserver = new ResizeObserver(() => {
          if (!disposed) map.resize()
        })
        resizeObserver.observe(containerRef.current)
      } catch {
        if (!disposed) setBootFailed(true)
      }
    }

    void boot()

    return () => {
      disposed = true
      resizeObserver?.disconnect()
      mapRef.current?.destroy()
      mapRef.current = null
      readyRef.current = false
      setReady(false)
    }
  }, [])

  useEffect(() => {
    if (!ready) return
    syncMarkers()
  }, [ready, syncMarkers])

  useEffect(() => {
    if (!ready) return
    syncRoute()
    fitCamera()
  }, [ready, syncRoute, fitCamera, origin, destination, currentLocation])

  useEffect(() => {
    if (!ready || !follow || !appConfig.map.followDriver) return
    mapRef.current?.setCenter(follow.lat, follow.lng, 16)
  }, [follow, ready])

  return (
    <div className={cn('map-shell', className)}>
      <div ref={containerRef} className="absolute inset-0" />
      {!ready && !bootFailed ? (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0A0F0C]">
          <div className="flex flex-col items-center gap-2">
            <Loader2 className="h-5 w-5 animate-spin text-brand/80" />
            <p className="text-[11px] text-muted-foreground">Cargando mapa</p>
          </div>
        </div>
      ) : null}
      {bootFailed ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#0A0F0C] px-8 text-center">
          <p className="text-sm font-medium text-foreground">El mapa no está disponible</p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Revisa tu conexión. Puedes seguir usando direcciones y el viaje.
          </p>
        </div>
      ) : null}
      {isPicking ? (
        <div className="pointer-events-none absolute left-1/2 top-4 z-10 -translate-x-1/2 rounded-full border border-brand/25 bg-background/90 px-3.5 py-1.5 text-[11px] font-medium text-brand shadow-lg backdrop-blur">
          Toca el mapa para fijar el punto
        </div>
      ) : null}
      <div
        className={cn(
          'absolute z-[6] flex items-center gap-1 rounded-md bg-black/35 px-1.5 py-0.5 text-[8.5px] leading-none text-white/60 backdrop-blur-sm',
          attributionClassName,
        )}
      >
        {MAP_PROVIDER === 'google' ? (
          <>
            <a
              href="https://www.google.com/intl/es/about/attribution/"
              target="_blank"
              rel="noreferrer"
              className="hover:text-white/90"
            >
              Google
            </a>
            <span>·</span>
          </>
        ) : null}
        {MAP_STYLE_URL.includes('maptiler') || MAP_TILES_URL.includes('maptiler') ? (
          <>
            <a href="https://www.maptiler.com/copyright/" target="_blank" rel="noreferrer" className="hover:text-white/90">
              © MapTiler
            </a>
            <span>·</span>
          </>
        ) : null}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="hover:text-white/90">
          © OpenStreetMap
        </a>
      </div>
      {onLocate ? (
        <button
          type="button"
          onClick={onLocate}
          aria-label="Centrar en mi ubicación"
          className="pressable absolute right-4 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-white/[0.08] bg-[#0F1612]/95 text-foreground shadow-lg backdrop-blur transition-colors hover:bg-secondary"
          style={{ bottom: 48 }}
        >
          {locating ? <Loader2 className="h-[18px] w-[18px] animate-spin" /> : <LocateFixed className="h-[18px] w-[18px]" />}
        </button>
      ) : null}
    </div>
  )
}
