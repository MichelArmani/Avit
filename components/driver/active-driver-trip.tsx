'use client'

import { motion } from 'framer-motion'
import { CheckCircle2, Clock3, MapPin, MessagesSquare, Navigation, Phone, Share2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

import { MapView } from '@/components/map/map-view'
import { CancelTripSheet } from '@/components/modals/cancel-trip-sheet'
import { ActionButton } from '@/components/ui-kit/button'
import { Avatar } from '@/components/ui-kit/avatar'
import { RatingStars } from '@/components/ui-kit/rating-stars'
import { Sheet } from '@/components/ui-kit/sheet'
import { driverApi, tripsApi } from '@/lib/api'
import { distance as formatDistance, money } from '@/lib/format'
import { openExternal } from '@/lib/platform'
import { useAppStore } from '@/lib/store'

export function ActiveDriverTrip({
  phase,
  onArrive,
  onComplete,
}: {
  phase: 'pickup' | 'dropoff'
  onArrive: () => Promise<void> | void
  onComplete: () => void
}) {
  const trip = useAppStore((state) => state.activeTrip)
  const currentLocation = useAppStore((state) => state.location)
  const setActiveTrip = useAppStore((state) => state.setActiveTrip)
  const [route, setRoute] = useState<number[][] | null>(null)
  const [arriving, setArriving] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const routeKey = useRef('')

  const start = phase === 'pickup' ? currentLocation ?? trip?.origin ?? null : trip?.origin ?? null
  const target = phase === 'pickup' ? trip?.origin ?? null : trip?.destination ?? null

  useEffect(() => {
    if (!trip || !target) return
    const key = `${phase}:${start?.lat}:${start?.lng}:${target.lat}:${target.lng}`
    if (routeKey.current === key) return
    routeKey.current = key
    let cancelled = false
    const load = async () => {
      if (!start) return
      const result = await tripsApi.calculateRoute(
        { lat: start.lat, lng: start.lng },
        { lat: target.lat, lng: target.lng },
        trip.vehicle_type ?? 'economy',
      )
      if (!cancelled && result.ok) setRoute(result.data.geometry)
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [phase, start, target, trip])

  if (!trip) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand/25 border-t-brand" />
      </div>
    )
  }

  const passenger = trip.passenger
  const arrive = async () => {
    setArriving(true)
    await onArrive()
    setArriving(false)
  }

  const cancelTrip = async (reason: string) => {
    setCancelling(true)
    const result = await driverApi.cancelTrip(trip.id, reason)
    setCancelling(false)
    if (!result.ok) {
      toast.error(result.error)
      return
    }
    setCancelOpen(false)
    setActiveTrip(null)
    toast.success('Viaje liberado. El pasajero seguirá buscando.')
  }

  const share = async () => {
    const text = `Viaje Avit en curso hacia ${trip.destination.address}.`
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: 'Viaje en Avit', text })
      } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(text)
        toast.success('Detalle copiado')
      }
    } catch {
      void 0
    }
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-background">
      <div className="relative h-[44%] min-h-[240px]">
        <MapView
          origin={start}
          destination={target}
          currentLocation={currentLocation}
          route={route}
          follow={phase === 'pickup' ? currentLocation : trip.driver?.location ?? currentLocation}
          paddingBottom={230}
        />
        <div className="absolute inset-x-4 top-0 z-10 safe-top pt-3">
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="glass flex items-center gap-3 rounded-2xl px-4 py-3">
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${phase === 'pickup' ? 'bg-brand text-brand-foreground' : 'bg-info/15 text-info'}`}>
              {phase === 'pickup' ? <Navigation className="h-[18px] w-[18px]" /> : <MapPin className="h-[18px] w-[18px]" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-semibold text-foreground">{phase === 'pickup' ? 'Ve a la recogida' : 'En ruta al destino'}</p>
              <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{phase === 'pickup' ? trip.origin.address : trip.destination.address}</p>
            </div>
            {phase === 'pickup' ? (
              <button
                type="button"
                onClick={() => setCancelOpen(true)}
                className="rounded-full border border-white/[0.08] px-3 py-1.5 text-[10.5px] font-medium text-muted-foreground"
              >
                Cancelar
              </button>
            ) : null}
          </motion.div>
        </div>
      </div>
