'use client'

import { AnimatePresence, motion } from 'framer-motion'
import {
  CarFront,
  CheckCircle2,
  Clock,
  MessagesSquare,
  Navigation,
  Phone,
  ShieldCheck,
  Share2,
  Star,
  Wallet,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

import { MapView } from '@/components/map/map-view'
import { CancelTripSheet } from '@/components/modals/cancel-trip-sheet'
import { PaymentSheet } from '@/components/modals/payment-sheet'
import { RatingSheet } from '@/components/modals/rating-sheet'
import { ActionButton } from '@/components/ui-kit/button'
import { Avatar } from '@/components/ui-kit/avatar'
import { Pill } from '@/components/ui-kit/display'
import { RatingStars } from '@/components/ui-kit/rating-stars'
import { tripsApi } from '@/lib/api'
import { duration as formatDuration, money, shortAddress } from '@/lib/format'
import { distanceKm } from '@/lib/geo'
import { openExternal } from '@/lib/platform'
import { useAppStore } from '@/lib/store'
import type { TripStatus } from '@/lib/types'

const STATUS_COPY: Record<string, { title: string; subtitle: string }> = {
  searching: { title: 'Buscando conductor', subtitle: 'Esto suele tardar menos de un minuto' },
  driver_assigned: { title: 'Conductor asignado', subtitle: 'Va en camino a tu punto de recogida' },
  driver_arriving: { title: 'Tu conductor está cerca', subtitle: 'Reúnete en el punto de recogida' },
  in_progress: { title: 'En camino', subtitle: 'Disfruta tu viaje' },
  pending_payment: { title: 'Viaje completado', subtitle: 'Realiza el pago al conductor' },
  waiting_for_rating: { title: '¡Llegaste!', subtitle: 'Califica tu experiencia' },
  completed: { title: 'Viaje completado', subtitle: 'Gracias por viajar con Avit' },
}

function progressFor(status: TripStatus): number {
  if (status === 'searching') return 0
  if (status === 'driver_assigned' || status === 'driver_arriving') return 1
  return 2
}

export function TripTracking({ onFinished }: { onFinished: () => void }) {
  const trip = useAppStore((state) => state.activeTrip)
  const currentLocation = useAppStore((state) => state.location)
  const setActiveTrip = useAppStore((state) => state.setActiveTrip)
  const [routeGeometry, setRouteGeometry] = useState<number[][] | null>(null)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [paymentOpen, setPaymentOpen] = useState(false)
  const [ratingOpen, setRatingOpen] = useState(false)
  const [ratingDismissed, setRatingDismissed] = useState(false)
  const routeKey = useRef('')

  const status = trip?.status ?? 'searching'
  const copy = STATUS_COPY[status] ?? STATUS_COPY.searching

  useEffect(() => {
    if (!trip) return
    const key = `${trip.origin.lat},${trip.origin.lng}-${trip.destination.lat},${trip.destination.lng}`
    if (routeKey.current === key) return
    routeKey.current = key
    let cancelled = false
    const load = async () => {
      const result = await tripsApi.calculateRoute(
        { lat: trip.origin.lat, lng: trip.origin.lng },
        { lat: trip.destination.lat, lng: trip.destination.lng },
        trip.vehicle_type ?? 'economy',
      )
      if (cancelled) return
      if (result.ok) setRouteGeometry(result.data.geometry)
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [trip])

  useEffect(() => {
    setRatingDismissed(false)
    setRatingOpen(false)
    setPaymentOpen(false)
  }, [trip?.id])

  useEffect(() => {
    if (status === 'waiting_for_rating' && !trip?.passenger_rated && !ratingDismissed) {
      setRatingOpen(true)
    }
  }, [status, trip?.passenger_rated, ratingDismissed])

  if (!trip) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand/25 border-t-brand" />
      </div>
    )
  }

  const driver = trip.driver
  const activePhase = progressFor(status)
  const isTraveling = status === 'in_progress'
  const canCancel = status === 'searching' || status === 'driver_assigned' || status === 'driver_arriving'
  const paid = Boolean(trip.passenger_payment_confirmed)
  const driverLocation = driver?.location ?? null
  const eta = driver?.eta ?? Math.max(1, Math.round((driverLocation ? distanceKm(driverLocation, trip.origin) : 3) * 3))

  const cancelTrip = async (reason: string) => {
    setCancelling(true)
    const result = await tripsApi.cancelTrip(trip.id, reason)
    setCancelling(false)
    if (!result.ok) {
      toast.error(result.error)
      return
    }
    setCancelOpen(false)
    setActiveTrip(null)
    toast.success('Solicitud cancelada')
    onFinished()
  }

  const shareTrip = async () => {
    const text = `Estoy en un viaje con Avit hacia ${shortAddress(trip.destination.address)}. Comparto mi recorrido por seguridad.`
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: 'Mi viaje en Avit', text })
        return
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(text)
        toast.success('Resumen del viaje copiado')
        return
      }
      toast.info(text)
    } catch {
      void 0
    }
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-background">
      <div className="relative h-[46%] min-h-[250px]">
        <MapView
          origin={{ lat: trip.origin.lat, lng: trip.origin.lng }}
          destination={{ lat: trip.destination.lat, lng: trip.destination.lng }}
          driverLocation={driverLocation}
          currentLocation={currentLocation}
          route={routeGeometry}
          follow={isTraveling ? driverLocation : null}
          paddingBottom={220}
        />
        <div className="absolute inset-x-4 top-0 z-10 safe-top pt-3">
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass flex items-center gap-3 rounded-2xl px-4 py-3"
          >
            <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand/15 text-brand">
              {status === 'searching' ? (
                <span className="absolute inset-0 animate-ping rounded-full border border-brand/40" />
              ) : null}
              {isTraveling ? <Navigation className="h-[18px] w-[18px]" /> : <Clock className="h-[18px] w-[18px]" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-semibold text-foreground">{copy.title}</p>
              <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{copy.subtitle}</p>
            </div>
            {status === 'driver_assigned' || status === 'driver_arriving' ? (
              <div className="text-right">
                <p className="tabular text-[18px] font-semibold leading-none text-brand">{eta}</p>
                <p className="text-[9.5px] text-muted-foreground">min</p>
              </div>
            ) : null}
            <div className="flex gap-1">
              {[0, 1, 2].map((index) => (
                <span
                  key={index}
                  className={`h-1 w-4 rounded-full ${index <= activePhase ? 'bg-brand' : 'bg-white/15'}`}
                />
              ))}
            </div>
          </motion.div>
        </div>
      </div>

      <div className="relative z-20 -mt-6 flex min-h-0 flex-1 flex-col overflow-hidden rounded-t-[28px] border-t border-white/[0.07] bg-background">
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-white/15" />
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 pb-5 pt-3 no-scrollbar">
          {status === 'searching' ? (
            <div className="flex flex-col items-center py-6 text-center">
              <div className="relative mb-4 flex h-24 w-24 items-center justify-center rounded-full border border-brand/20 bg-brand/[0.05]">
                <motion.span
                  className="absolute inset-0 rounded-full border border-brand/40"
                  animate={{ scale: [1, 1.45], opacity: [0.6, 0] }}
                  transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
                />
                <CarFront className="h-9 w-9 text-brand" />
              </div>
              <p className="text-[15px] font-semibold text-foreground">Conectando con conductores</p>
              <p className="mt-1 max-w-[250px] text-[12px] leading-relaxed text-muted-foreground">
                Estamos avisando a los conductores más cercanos. Mantén la app abierta.
              </p>
            </div>
          ) : null}

          {(status === 'driver_assigned' || status === 'driver_arriving' || isTraveling) && driver ? (
            <div className="flex items-center gap-3.5 rounded-2xl border border-white/[0.07] bg-card px-4 py-4">
              <Avatar name={driver.name} size={54} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold text-foreground">{driver.name}</p>
                <div className="mt-1 flex items-center gap-2">
                  <RatingStars value={driver.rating || 5} size={12} />
                  <span className="text-[11px] text-muted-foreground">{Number(driver.rating || 5).toFixed(1)}</span>
                </div>
                <p className="mt-1 truncate text-[11.5px] text-muted-foreground">
                  {[driver.vehicle?.color, driver.vehicle?.make, driver.vehicle?.model].filter(Boolean).join(' ') || 'Vehículo'}
                </p>
                {driver.vehicle?.plate ? (
                  <p className="mt-0.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-foreground/80">
                    {driver.vehicle.plate}
                  </p>
                ) : null}
              </div>
              <div className="flex gap-2">
                <a
                  href={`tel:${driver.phone}`}
                  aria-label="Llamar al conductor"
                  className="pressable flex h-11 w-11 items-center justify-center rounded-full bg-brand text-brand-foreground"
                >
                  <Phone className="h-[18px] w-[18px]" />
                </a>
                <button
                  type="button"
                  onClick={() => void openExternal(`sms:${driver.phone}`)}
                  aria-label="Enviar mensaje"
                  className="pressable flex h-11 w-11 items-center justify-center rounded-full bg-white/[0.06] text-foreground"
                >
                  <MessagesSquare className="h-[18px] w-[18px]" />
                </button>
              </div>
            </div>
          ) : null}

          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-4">
            <div className="flex items-start gap-3">
              <span className="mt-1 flex h-2.5 w-2.5 shrink-0 rounded-full bg-brand" />
              <div className="min-w-0 flex-1">
                <p className="text-[10.5px] uppercase tracking-[0.08em] text-muted-foreground/70">Recogida</p>
                <p className="mt-0.5 text-[13px] font-medium leading-snug text-foreground">{trip.origin.address}</p>
              </div>
            </div>
            <div className="ml-[4px] my-2 h-3 w-px bg-white/10" />
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />