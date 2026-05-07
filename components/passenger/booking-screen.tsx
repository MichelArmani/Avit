'use client'

import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowUpDown,
  Banknote,
  CarFront,
  Check,
  ChevronRight,
  Crown,
  Loader2,
  MapPin,
  Navigation,
  Sparkles,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'

import { MapView } from '@/components/map/map-view'
import { PlaceSearchSheet, type SelectedPlace } from '@/components/modals/place-search-sheet'
import { FormError, FormNotice } from '@/components/auth/auth-shell'
import { ActionButton } from '@/components/ui-kit/button'
import { tripsApi } from '@/lib/api'
import { distance as formatDistance, duration as formatDuration, money, shortAddress } from '@/lib/format'
import { reversePoint } from '@/lib/geo'
import { useAppStore } from '@/lib/store'
import type { ActiveTrip, FavoritePlace, RouteEstimate, VehicleType } from '@/lib/types'
import { cn } from '@/lib/utils'

interface RouteField {
  address: string
  lat?: number
  lng?: number
}

const VEHICLES: Array<{ id: VehicleType; name: string; description: string; icon: typeof CarFront }> = [
  { id: 'economy', name: 'Económico', description: 'La opción más accesible', icon: CarFront },
  { id: 'comfort', name: 'Comfort', description: 'Más espacio y comodidad', icon: Sparkles },
  { id: 'premium', name: 'Premium', description: 'Vehículos de gama alta', icon: Crown },
]

type Step = 'location' | 'vehicle' | 'confirm'

export function BookingScreen({
  onClose,
  initialDestination,
}: {
  onClose: () => void
  initialDestination?: FavoritePlace | null
}) {
  const currentLocation = useAppStore((state) => state.location)
  const locationLabel = useAppStore((state) => state.locationLabel)
  const locationStatus = useAppStore((state) => state.locationStatus)
  const refreshLocation = useAppStore((state) => state.refreshLocation)
  const favorites = useAppStore((state) => state.favorites)
  const setActiveTrip = useAppStore((state) => state.setActiveTrip)

  const [step, setStep] = useState<Step>('location')
  const [pickup, setPickup] = useState<RouteField>(() =>
    currentLocation ? { address: locationLabel || 'Mi ubicación', lat: currentLocation.lat, lng: currentLocation.lng } : { address: '' },
  )
  const [destination, setDestination] = useState<RouteField>(() =>
    initialDestination?.coordinates
      ? { address: initialDestination.address, lat: initialDestination.coordinates.lat, lng: initialDestination.coordinates.lng }
      : { address: '' },
  )
  const [pickerTarget, setPickerTarget] = useState<'pickup' | 'destination' | null>(null)
  const [pickOnMap, setPickOnMap] = useState<'pickup' | 'destination' | null>(null)
  const [selectedVehicle, setSelectedVehicle] = useState<VehicleType>('economy')
  const [estimates, setEstimates] = useState<Partial<Record<VehicleType, RouteEstimate>>>({})
  const [calculating, setCalculating] = useState(false)
  const [routeGeometry, setRouteGeometry] = useState<number[][] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (pickup.address || !currentLocation) return
    setPickup({ address: locationLabel || 'Mi ubicación', lat: currentLocation.lat, lng: currentLocation.lng })
  }, [currentLocation, locationLabel, pickup.address])

  useEffect(() => {
    if (locationStatus === 'idle') void refreshLocation()
  }, [locationStatus, refreshLocation])

  useEffect(() => {
    if (!initialDestination?.coordinates) return
    if (step !== 'location') return
    if (!pickup.lat || !pickup.lng) return
    setStep('vehicle')
  }, [initialDestination, pickup.lat, pickup.lng, step])

  const hasPoints = Boolean(pickup.lat && pickup.lng && destination.lat && destination.lng)

  useEffect(() => {
    if (!pickup.lat || !pickup.lng || !destination.lat || !destination.lng) {
      setEstimates({})
      setRouteGeometry(null)
      setCalculating(false)
      return
    }
    let cancelled = false
    setCalculating(true)
    setError(null)
    const timer = setTimeout(() => {
      const origin = { lat: pickup.lat as number, lng: pickup.lng as number }
      const target = { lat: destination.lat as number, lng: destination.lng as number }
      void Promise.all(VEHICLES.map((vehicle) => tripsApi.calculateRoute(origin, target, vehicle.id))).then((responses) => {
        if (cancelled) return
        const next: Partial<Record<VehicleType, RouteEstimate>> = {}
        responses.forEach((response, index) => {
          if (response.ok) next[VEHICLES[index].id] = response.data
        })
        setEstimates(next)
        setCalculating(false)
        if (!next.economy && !next.comfort && !next.premium) {
          setError('No pudimos calcular la ruta. Revisa tu conexión e inténtalo de nuevo.')
        }
      })
    }, 350)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [pickup.lat, pickup.lng, destination.lat, destination.lng])

  useEffect(() => {
    const estimate = estimates[selectedVehicle] ?? estimates.economy ?? estimates.comfort ?? estimates.premium
    setRouteGeometry(estimate?.geometry?.length ? estimate.geometry : null)
  }, [estimates, selectedVehicle])

  const activeEstimate = estimates[selectedVehicle] ?? null
  const summaryEstimate = activeEstimate ?? estimates.economy ?? estimates.comfort ?? estimates.premium ?? null

  const applyPlace = (target: 'pickup' | 'destination', place: SelectedPlace) => {
    const value = { address: place.address, lat: place.lat, lng: place.lng }
    if (target === 'pickup') setPickup(value)
    else setDestination(value)
    setPickerTarget(null)
    setError(null)
  }

  const useMyLocation = async () => {
    setPickerTarget(null)
    await refreshLocation()
    const state = useAppStore.getState()
    if (!state.location) {
      toast.error('No pudimos obtener tu ubicación')
      return
    }
    applyPlace('pickup', {
      address: state.locationLabel || 'Mi ubicación',
      lat: state.location.lat,
      lng: state.location.lng,
    })
  }

  const handleMapPick = async (point: { lat: number; lng: number }) => {
    if (!pickOnMap) return
    const target = pickOnMap
    setPickOnMap(null)
    const address = await reversePoint(point)
    applyPlace(target, { address, lat: point.lat, lng: point.lng })
  }

  const swap = () => {
    setPickup(destination)
    setDestination(pickup)
  }

  const requestTrip = async () => {
    if (!hasPoints) {
      setError('Completa la recogida y el destino.')
      return
    }
    if (!activeEstimate) {
      setError('Espera a que calculemos la tarifa.')
      return
    }
    setSubmitting(true)
    setError(null)
    const result = await tripsApi.requestTrip({
      origin_lat: pickup.lat as number,
      origin_lng: pickup.lng as number,
      dest_lat: destination.lat as number,
      dest_lng: destination.lng as number,
      origin_address: pickup.address,
      dest_address: destination.address,
      vehicle_type: selectedVehicle,
      payment_method: 'cash',
      estimated_price: activeEstimate.price,
      estimated_distance: activeEstimate.distanceKm,
      estimated_duration: activeEstimate.durationMinutes,
    })

    if (!result.ok) {
      if (result.status === 409) {
        const current = await tripsApi.getCurrentTrip()
        if (current.ok && current.data) {
          setActiveTrip(current.data)
          toast.info('Tienes un viaje activo. Te llevamos a él.')
          onClose()
          setSubmitting(false)
          return
        }
      }
      setSubmitting(false)
      setError(result.error)
      return
    }

    const now = new Date().toISOString()
    const trip: ActiveTrip = {
      id: result.data.trip_id,
      status: 'searching',
      origin: { lat: pickup.lat as number, lng: pickup.lng as number, address: pickup.address },
      destination: { lat: destination.lat as number, lng: destination.lng as number, address: destination.address },
      price: result.data.estimated_price ?? activeEstimate.price,
      distance_km: result.data.estimated_distance ?? activeEstimate.distanceKm,
      duration_minutes: result.data.estimated_duration ?? activeEstimate.durationMinutes,
      created_at: now,
      payment_method: 'cash',
      vehicle_type: selectedVehicle,
      passenger_payment_confirmed: false,
      driver_payment_confirmed: false,
    }
    setActiveTrip(trip)
    setSubmitting(false)
    toast.success('Buscando un conductor cerca de ti')
    onClose()
  }

  const goBack = () => {
    if (pickOnMap) {
      setPickOnMap(null)
      return
    }
    if (step === 'confirm') {
      setStep('vehicle')
      return
    }
    if (step === 'vehicle') {
      setStep('location')
      return
    }
    onClose()
  }

  const favoritesWithCoords = useMemo(() => favorites.filter((place) => place.coordinates), [favorites])

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-background">
      <div className="relative h-[38%] min-h-[220px]">
        <MapView
          origin={pickup.lat && pickup.lng ? { lat: pickup.lat, lng: pickup.lng } : null}
          destination={destination.lat && destination.lng ? { lat: destination.lat, lng: destination.lng } : null}
          currentLocation={currentLocation}
          route={routeGeometry}
          isPicking={Boolean(pickOnMap)}
          onPick={(point) => void handleMapPick(point)}
          paddingBottom={170}
        />
        <div className="absolute left-4 top-4 z-10 safe-top">
          <button
            type="button"
            onClick={goBack}
            aria-label="Volver"
            className="pressable flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.08] bg-card/90 text-foreground backdrop-blur"
          >
            <ArrowLeft className="h-[18px] w-[18px]" />
          </button>
        </div>
        {pickOnMap ? (
          <button
            type="button"
            onClick={() => setPickOnMap(null)}
            className="absolute right-4 top-4 z-10 flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-card/90 px-3 py-2 text-[11px] font-medium text-foreground backdrop-blur"
            style={{ marginTop: 'env(safe-area-inset-top, 0px)' }}
          >
            <X className="h-3.5 w-3.5" />
            Cancelar
          </button>
        ) : null}
      </div>

      <div className="relative z-10 -mt-6 flex min-h-0 flex-1 flex-col overflow-hidden rounded-t-[28px] border-t border-white/[0.07] bg-background">
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-white/15" />
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 pt-3 no-scrollbar">
          <AnimatePresence mode="wait" initial={false}>
            {step === 'location' ? (
              <motion.div
                key="location"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="space-y-4"
              >
                <div>