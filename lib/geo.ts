import { appConfig, resolvedGeocodingProvider } from '@/config/app.config'
import { geoApi } from '@/lib/api'
import type { GeoPoint, PlaceSearchResult } from '@/lib/types'

const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org'
const GOOGLE_PLACES_BASE = 'https://maps.googleapis.com/maps/api/place'
const GOOGLE_GEOCODE_BASE = 'https://maps.googleapis.com/maps/api/geocode/json'
const MAPBOX_BASE = 'https://api.mapbox.com/geocoding/v5/mapbox.places'
const LOCATIONIQ_BASE = 'https://us1.locationiq.com/v1'
const COUNTRY = appConfig.map.countryRestriction
const LANGUAGE = appConfig.map.language

const reverseCache = new Map<string, string>()
const searchCache = new Map<string, { expiresAt: number; results: PlaceSearchResult[] }>()

export function isValidPoint(point: GeoPoint | null | undefined): point is GeoPoint {
  return Boolean(
    point &&
      Number.isFinite(point.lat) &&
      Number.isFinite(point.lng) &&
      point.lat >= -90 &&
      point.lat <= 90 &&
      point.lng >= -180 &&
      point.lng <= 180,
  )
}

export function distanceKm(from: GeoPoint, to: GeoPoint): number {
  const radius = 6371
  const lat1 = (from.lat * Math.PI) / 180
  const lat2 = (to.lat * Math.PI) / 180
  const deltaLat = ((to.lat - from.lat) * Math.PI) / 180
  const deltaLng = ((to.lng - from.lng) * Math.PI) / 180
  const a =
    Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLng / 2) * Math.sin(deltaLng / 2)
  return radius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function midpoint(from: GeoPoint, to: GeoPoint): GeoPoint {
  return { lat: (from.lat + to.lat) / 2, lng: (from.lng + to.lng) / 2 }
}

function normalizeResult(raw: Record<string, unknown>): PlaceSearchResult | null {
  const lat = Number(raw.lat)
  const lng = Number(raw.lng ?? raw.lon)
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  const description = String(raw.description ?? raw.display_name ?? '')
  const main = String(raw.main_text ?? raw.name ?? description.split(',')[0] ?? 'Ubicación')
  const secondary = String(raw.secondary_text ?? description.split(',').slice(1).join(',').trim())
  return {
    id: String(raw.place_id ?? raw.id ?? `${lat},${lng}`),
    description,
    main_text: main,
    secondary_text: secondary,
    lat,
    lng,
  }
}

async function searchGoogle(query: string, near?: GeoPoint | null, signal?: AbortSignal): Promise<PlaceSearchResult[]> {
  const key = appConfig.apiKeys.googlePlaces || appConfig.apiKeys.googleMaps
  if (!key) return []
  const params = new URLSearchParams({
    query,
    key,
    language: LANGUAGE,
  })
  if (COUNTRY) params.append('components', `country:${COUNTRY}`)
  if (near) {
    params.append('location', `${near.lat},${near.lng}`)
    params.append('radius', String(appConfig.trips.searchRadiusKm * 1000))
  }
  const response = await fetch(`${GOOGLE_PLACES_BASE}/textsearch/json?${params.toString()}`, { signal })
  if (!response.ok) return []
  const payload = (await response.json()) as { results?: Array<Record<string, unknown>> }
  return (payload.results ?? [])
    .map((item) => {
      const geometry = item.geometry as { location?: { lat?: number; lng?: number } } | undefined
      const lat = Number(geometry?.location?.lat)
      const lng = Number(geometry?.location?.lng)
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
      const description = String(item.formatted_address ?? item.name ?? '')
      return {
        id: String(item.place_id ?? `${lat},${lng}`),
        description,
        main_text: String(item.name ?? description.split(',')[0] ?? 'Ubicación'),
        secondary_text: String(item.vicinity ?? description.split(',').slice(1).join(',').trim()),
        lat,
        lng,
      } satisfies PlaceSearchResult
    })
    .filter((item): item is PlaceSearchResult => item !== null)
}

async function searchMapbox(query: string, near?: GeoPoint | null, signal?: AbortSignal): Promise<PlaceSearchResult[]> {
  const key = appConfig.apiKeys.mapbox
  if (!key) return []
  const params = new URLSearchParams({
    access_token: key,
    limit: '6',
    language: LANGUAGE,
    country: COUNTRY,
  })
  if (near) params.append('proximity', `${near.lng},${near.lat}`)
  const response = await fetch(`${MAPBOX_BASE}/${encodeURIComponent(query)}.json?${params.toString()}`, { signal })
  if (!response.ok) return []
  const payload = (await response.json()) as { features?: Array<Record<string, unknown>> }
  return (payload.features ?? [])
    .map((item) => {
      const center = item.center as [number, number] | undefined
      const lat = Number(center?.[1])
      const lng = Number(center?.[0])
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
      const description = String(item.place_name ?? item.text ?? '')
      return {
        id: String(item.id ?? `${lat},${lng}`),
        description,
        main_text: String(item.text ?? description.split(',')[0] ?? 'Ubicación'),
        secondary_text: description.split(',').slice(1).join(',').trim(),
        lat,
        lng,
      } satisfies PlaceSearchResult
    })
    .filter((item): item is PlaceSearchResult => item !== null)
}

async function searchLocationIq(query: string, near?: GeoPoint | null, signal?: AbortSignal): Promise<PlaceSearchResult[]> {
  const key = appConfig.apiKeys.locationIq
  if (!key) return []
  const params = new URLSearchParams({
    key,
    q: query,
    format: 'json',
    limit: '6',
    'accept-language': LANGUAGE,
    addressdetails: '1',
    countrycodes: COUNTRY,
  })
  if (near) {
    const delta = 0.75
    params.append('viewbox', `${near.lng - delta},${near.lat + delta},${near.lng + delta},${near.lat - delta}`)
    params.append('bounded', '0')
  }
  const response = await fetch(`${LOCATIONIQ_BASE}/search.php?${params.toString()}`, { signal })
  if (!response.ok) return []
  const payload = await response.json()
  if (!Array.isArray(payload)) return []
  return payload
    .map((item) => normalizeResult(item as Record<string, unknown>))
    .filter((item): item is PlaceSearchResult => item !== null)
}

async function searchDirect(query: string, near?: GeoPoint | null, signal?: AbortSignal): Promise<PlaceSearchResult[]> {
  const provider = resolvedGeocodingProvider()
  if (provider === 'google') return searchGoogle(query, near, signal)
  if (provider === 'mapbox') return searchMapbox(query, near, signal)
  if (provider === 'locationiq') return searchLocationIq(query, near, signal)

  const params = new URLSearchParams({
    q: query,
    format: 'jsonv2',
    limit: '6',
    'accept-language': LANGUAGE,
    addressdetails: '1',
    countrycodes: COUNTRY,
  })
  if (near) {
    const delta = 0.75
    params.append('viewbox', `${near.lng - delta},${near.lat + delta},${near.lng + delta},${near.lat - delta}`)
    params.append('bounded', '0')
  }
  const response = await fetch(`${NOMINATIM_BASE}/search?${params.toString()}`, { signal })
  if (!response.ok) return []
  const payload = await response.json()
  if (!Array.isArray(payload)) return []
  return payload
    .map((item) => normalizeResult(item as Record<string, unknown>))
    .filter((item): item is PlaceSearchResult => item !== null)
}

export async function searchPlaces(
  query: string,
  near?: GeoPoint | null,
  signal?: AbortSignal,
): Promise<PlaceSearchResult[]> {
  const term = query.trim()
  if (term.length < 2) return []
  const cacheKey = `${term.toLowerCase()}|${near?.lat?.toFixed(2) ?? ''}|${near?.lng?.toFixed(2) ?? ''}`
  const cached = searchCache.get(cacheKey)
  if (cached && cached.expiresAt > Date.now()) return cached.results

  const remote = await geoApi.search(term, near, signal)
  let results: PlaceSearchResult[] = []
  if (remote.ok) {
    results = remote.data
  } else if (!signal?.aborted) {
    try {
      results = await searchDirect(term, near, signal)
    } catch {
      results = []
    }
  }

  if (!signal?.aborted) {
    searchCache.set(cacheKey, { expiresAt: Date.now() + 120000, results })
    if (searchCache.size > 60) {
      const oldest = searchCache.keys().next().value
      if (oldest) searchCache.delete(oldest)
    }
  }
  return results
}

async function reverseDirect(point: GeoPoint, signal?: AbortSignal): Promise<string | null> {
  const provider = resolvedGeocodingProvider()
  if (provider === 'google') {
    const key = appConfig.apiKeys.googleMaps
    if (!key) return null
    const params = new URLSearchParams({ latlng: `${point.lat},${point.lng}`, key, language: LANGUAGE })
    const response = await fetch(`${GOOGLE_GEOCODE_BASE}?${params.toString()}`, { signal })
    if (!response.ok) return null
    const payload = (await response.json()) as { results?: Array<{ formatted_address?: string }> }
    return payload.results?.[0]?.formatted_address ?? null
  }
  if (provider === 'mapbox') {
    const key = appConfig.apiKeys.mapbox
    if (!key) return null
    const params = new URLSearchParams({ access_token: key, language: LANGUAGE })
    const response = await fetch(`${MAPBOX_BASE}/${point.lng},${point.lat}.json?${params.toString()}`, { signal })
    if (!response.ok) return null
    const payload = (await response.json()) as { features?: Array<{ place_name?: string }> }
    return payload.features?.[0]?.place_name ?? null
  }
  if (provider === 'locationiq') {
    const key = appConfig.apiKeys.locationIq
    if (!key) return null
    const params = new URLSearchParams({
      key,
      lat: String(point.lat),
      lon: String(point.lng),
      format: 'json',
      'accept-language': LANGUAGE,
      zoom: '18',
    })
    const response = await fetch(`${LOCATIONIQ_BASE}/reverse.php?${params.toString()}`, { signal })
    if (!response.ok) return null
    const payload = (await response.json()) as { display_name?: string }
    return payload.display_name ?? null
  }

  const params = new URLSearchParams({
    lat: String(point.lat),
    lon: String(point.lng),
    format: 'jsonv2',
    'accept-language': 'es',
    zoom: '18',
    addressdetails: '1',
  })
  const response = await fetch(`${NOMINATIM_BASE}/reverse?${params.toString()}`, { signal })
  if (!response.ok) return null
  const payload = await response.json()
  const address = payload && typeof payload === 'object' ? String((payload as Record<string, unknown>).display_name ?? '') : ''
  if (!address) return null
  const parts = address.split(',').map((part) => part.trim()).filter(Boolean)
  return parts.slice(0, 3).join(', ')
}

export async function reversePoint(point: GeoPoint, signal?: AbortSignal): Promise<string> {
  const key = `${point.lat.toFixed(5)},${point.lng.toFixed(5)}`
  const cached = reverseCache.get(key)
  if (cached) return cached

  const remote = await geoApi.reverse(point, signal)
  let address = ''
  if (remote.ok && remote.data?.address) {
    address = remote.data.address
  } else if (!signal?.aborted) {
    try {
      address = (await reverseDirect(point, signal)) ?? ''
    } catch {
      address = ''
    }
  }

  if (!address) return 'Ubicación seleccionada'
  const short = address.split(',').map((part) => part.trim()).filter(Boolean).slice(0, 3).join(', ')
  reverseCache.set(key, short)
  if (reverseCache.size > 80) {
    const oldest = reverseCache.keys().next().value
    if (oldest) reverseCache.delete(oldest)
  }
  return short
}
