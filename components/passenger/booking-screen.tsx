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
                  <h2 className="text-[22px] font-semibold tracking-[-0.03em] text-foreground">Planifica tu viaje</h2>
                  <p className="mt-1 text-[12.5px] text-muted-foreground">Elige desde dónde te recogemos y a dónde vas.</p>
                </div>

                <div className="relative rounded-3xl border border-white/[0.07] bg-card p-2">
                  <button
                    type="button"
                    onClick={() => setPickerTarget('pickup')}
                    className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition-colors hover:bg-white/[0.03]"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand/15">
                      <span className="h-2.5 w-2.5 rounded-full bg-brand" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[10.5px] uppercase tracking-[0.1em] text-muted-foreground/70">Recogida</span>
                      <span className={cn('mt-0.5 block truncate text-[13.5px]', pickup.address ? 'font-medium text-foreground' : 'text-muted-foreground')}>
                        {pickup.address || 'Elige el punto de recogida'}
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 text-muted-foreground/50" />
                  </button>

                  <div className="flex items-center gap-3 px-3">
                    <div className="flex h-8 w-8 justify-center">
                      <div className="h-3 w-px bg-white/10" />
                    </div>
                    <div className="h-px flex-1 bg-white/[0.05]" />
                    {pickup.address && destination.address ? (
                      <button
                        type="button"
                        onClick={swap}
                        aria-label="Intercambiar puntos"
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.05] text-muted-foreground transition-colors hover:text-foreground"
                      >
                        <ArrowUpDown className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    onClick={() => setPickerTarget('destination')}
                    className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition-colors hover:bg-white/[0.03]"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/[0.05]">
                      <MapPin className="h-4 w-4 text-brand" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[10.5px] uppercase tracking-[0.1em] text-muted-foreground/70">Destino</span>
                      <span className={cn('mt-0.5 block truncate text-[13.5px]', destination.address ? 'font-medium text-foreground' : 'text-muted-foreground')}>
                        {destination.address || '¿A dónde vas?'}
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 text-muted-foreground/50" />
                  </button>
                </div>

                {favoritesWithCoords.length > 0 ? (
                  <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                    {favoritesWithCoords.map((place) => (
                      <button
                        key={place.id}
                        type="button"
                        onClick={() => {
                          if (!place.coordinates) return
                          applyPlace('destination', {
                            address: place.address,
                            lat: place.coordinates.lat,
                            lng: place.coordinates.lng,
                          })
                        }}
                        className="flex shrink-0 items-center gap-1.5 rounded-full border border-white/[0.07] bg-white/[0.03] px-3 py-2 text-[11.5px] font-medium text-foreground"
                      >
                        <MapPin className="h-3 w-3 text-brand" />
                        {place.name}
                      </button>
                    ))}
                  </div>
                ) : null}

                {!pickup.address && locationStatus === 'denied' ? (
                  <FormNotice tone="warning" message="No tenemos acceso a tu ubicación. Escribe el punto de recogida o actívala en los ajustes del teléfono." />
                ) : null}

                <ActionButton fullWidth disabled={!hasPoints} onClick={() => setStep('vehicle')} icon={<Navigation className="h-4 w-4" />}>
                  Ver vehículos
                </ActionButton>
              </motion.div>
            ) : null}

            {step === 'vehicle' ? (
              <motion.div
                key="vehicle"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="space-y-4"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-[22px] font-semibold tracking-[-0.03em] text-foreground">Elige tu viaje</h2>
                    <p className="mt-1 text-[12.5px] text-muted-foreground">
                      {summaryEstimate ? `${formatDistance(summaryEstimate.distanceKm)} · ${formatDuration(summaryEstimate.durationMinutes)}` : 'Calculando ruta'}
                    </p>
                  </div>
                  {calculating ? <Loader2 className="h-4 w-4 animate-spin text-brand" /> : null}
                </div>

                <div className="space-y-2">
                  {VEHICLES.map((vehicle) => {
                    const estimate = estimates[vehicle.id]
                    const selected = selectedVehicle === vehicle.id
                    return (
                      <button
                        key={vehicle.id}
                        type="button"
                        onClick={() => setSelectedVehicle(vehicle.id)}
                        className={cn(
                          'flex w-full items-center gap-3.5 rounded-2xl border px-4 py-3.5 text-left transition-all',
                          selected ? 'border-brand/50 bg-brand/[0.07]' : 'border-white/[0.06] bg-white/[0.02] hover:border-white/15',
                        )}
                      >
                        <span
                          className={cn(
                            'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors',
                            selected ? 'bg-brand text-brand-foreground' : 'bg-white/[0.05] text-muted-foreground',
                          )}
                        >
                          <vehicle.icon className="h-5 w-5" strokeWidth={1.8} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[14px] font-semibold text-foreground">{vehicle.name}</span>
                          <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">{vehicle.description}</span>
                        </span>
                        <span className="text-right">
                          <span className="tabular block text-[15px] font-semibold text-foreground">
                            {estimate ? money(estimate.price) : calculating ? '···' : '—'}
                          </span>
                          <span className="block text-[10px] text-muted-foreground">tarifa est.</span>
                        </span>
                        {selected ? (
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand text-brand-foreground">
                            <Check className="h-3 w-3" strokeWidth={3} />
                          </span>
                        ) : null}
                      </button>
                    )
                  })}
                </div>

                <div className="flex items-center gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
                  <Banknote className="h-4 w-4 text-brand" />
                  <div className="flex-1">
                    <p className="text-[12.5px] font-medium text-foreground">Pago al conductor</p>
                    <p className="text-[10.5px] text-muted-foreground">Efectivo o Pago Móvil al finalizar</p>
                  </div>
                </div>

                <FormError message={error} />
                <ActionButton
                  fullWidth
                  disabled={!activeEstimate}
                  onClick={() => setStep('confirm')}
                  iconRight={<ChevronRight className="h-4 w-4" />}
                >
                  Continuar
                </ActionButton>
              </motion.div>
            ) : null}

            {step === 'confirm' ? (
              <motion.div
                key="confirm"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="space-y-4"
              >
                <div>
                  <h2 className="text-[22px] font-semibold tracking-[-0.03em] text-foreground">Confirma tu viaje</h2>
                  <p className="mt-1 text-[12.5px] text-muted-foreground">Revisa los detalles antes de solicitar.</p>
                </div>

                <div className="space-y-3 rounded-2xl border border-white/[0.06] bg-card px-4 py-4">
                  <div className="flex items-start gap-3">
                    <span className="mt-1 flex h-2.5 w-2.5 shrink-0 rounded-full bg-brand" />
                    <div className="min-w-0">
                      <p className="text-[10.5px] uppercase tracking-[0.08em] text-muted-foreground/70">Recogida</p>
                      <p className="mt-0.5 text-[13px] font-medium leading-snug text-foreground">{pickup.address}</p>
                    </div>
                  </div>
                  <div className="ml-[4px] h-3 w-px bg-white/10" />
                  <div className="flex items-start gap-3">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
                    <div className="min-w-0">
                      <p className="text-[10.5px] uppercase tracking-[0.08em] text-muted-foreground/70">Destino</p>
                      <p className="mt-0.5 text-[13px] font-medium leading-snug text-foreground">{destination.address}</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-4">
                  <div className="flex justify-between text-[12.5px]">
                    <span className="text-muted-foreground">Vehículo</span>
                    <span className="font-medium text-foreground">{VEHICLES.find((vehicle) => vehicle.id === selectedVehicle)?.name}</span>
                  </div>
                  <div className="flex justify-between text-[12.5px]">
                    <span className="text-muted-foreground">Distancia</span>
                    <span className="font-medium text-foreground">{formatDistance(activeEstimate?.distanceKm)}</span>
                  </div>
                  <div className="flex justify-between text-[12.5px]">
                    <span className="text-muted-foreground">Duración</span>
                    <span className="font-medium text-foreground">{formatDuration(activeEstimate?.durationMinutes)}</span>
                  </div>
                  {activeEstimate && activeEstimate.surge > 1 ? (
                    <div className="flex justify-between text-[12.5px]">
                      <span className="text-muted-foreground">Demanda</span>
                      <span className="font-medium text-warning">{activeEstimate.surge.toFixed(1)}x</span>
                    </div>
                  ) : null}
                  <div className="mt-1 flex items-end justify-between border-t border-white/[0.06] pt-3">
                    <span className="text-[12.5px] font-medium text-muted-foreground">Total estimado</span>
                    <span className="tabular text-[24px] font-semibold leading-none text-foreground">{money(activeEstimate?.price)}</span>
                  </div>
                </div>

                <p className="px-1 text-[10.5px] leading-relaxed text-muted-foreground/80">
                  La tarifa puede variar por tráfico, espera o cambios de ruta. El pago se realiza directo al conductor.
                </p>
                <FormError message={error} />
                <ActionButton fullWidth loading={submitting} onClick={() => void requestTrip()} disabled={!activeEstimate}>
                  {`Solicitar viaje · ${money(activeEstimate?.price)}`}
                </ActionButton>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </div>

      <PlaceSearchSheet
        open={pickerTarget !== null}
        title={pickerTarget === 'pickup' ? 'Punto de recogida' : '¿A dónde vas?'}
        onClose={() => setPickerTarget(null)}
        onSelect={(place) => {
          if (!pickerTarget) return
          applyPlace(pickerTarget, place)
        }}
        favorites={favorites}
        currentLabel={pickerTarget === 'pickup' ? shortAddress(pickup.address) : shortAddress(destination.address)}
        onUseCurrent={pickerTarget === 'pickup' ? () => void useMyLocation() : undefined}
        onPickOnMap={
          pickerTarget
            ? () => {
                const target = pickerTarget
                setPickerTarget(null)
                setPickOnMap(target)
              }
            : undefined
        }
      />
    </div>
  )
}
