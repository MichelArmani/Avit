'use client'

import { motion } from 'framer-motion'
import { Check, Clock3, MapPin, Navigation, Star, X } from 'lucide-react'
import { useEffect, useRef } from 'react'

import { useBackHandler } from '@/hooks/use-back-handler'
import { useCountdown } from '@/hooks/use-countdown'
import { TRIP_REQUEST_WINDOW_SECONDS } from '@/lib/config'
import { distance, money } from '@/lib/format'
import type { AvailableTrip } from '@/lib/types'

export function TripRequestCard({
  trip,
  onAccept,
  onReject,
  processing,
}: {
  trip: AvailableTrip
  onAccept: () => void
  onReject: () => void
  processing: boolean
}) {
  const { secondsLeft } = useCountdown(TRIP_REQUEST_WINDOW_SECONDS, true, trip.trip_id)
  const handled = useRef(false)

  useBackHandler(() => true)

  useEffect(() => {
    handled.current = false
  }, [trip.trip_id])

  useEffect(() => {
    if (processing || handled.current) return
    if (secondsLeft <= 0) {
      handled.current = true
      onReject()
    }
  }, [secondsLeft, processing, onReject])

  const progress = Math.max(0, Math.min(100, (secondsLeft / TRIP_REQUEST_WINDOW_SECONDS) * 100))

  return (
    <div className="absolute inset-0 z-40 flex items-end justify-center">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/70 backdrop-blur-[2px]"
      />
      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 30, stiffness: 330 }}
        role="dialog"
        aria-modal="true"
        aria-label="Nueva solicitud de viaje"
        className="relative w-full max-w-[560px] overflow-hidden rounded-t-[28px] border-t border-brand/25 bg-popover safe-bottom"
      >
        <div className="h-1 bg-white/[0.06]">
          <div className="h-full bg-brand transition-[width] duration-1000 ease-linear" style={{ width: `${progress}%` }} />
        </div>
        <div className="space-y-4 px-5 pb-5 pt-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="flex h-2 w-2 animate-pulse rounded-full bg-brand" />
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-brand">Nueva solicitud</p>
              </div>
              <h2 className="mt-1 text-[22px] font-semibold tracking-[-0.03em] text-foreground">Viaje cerca de ti</h2>
              <p className="mt-0.5 text-[11.5px] text-muted-foreground">Responde antes de que termine el tiempo.</p>
            </div>
            <div className="flex flex-col items-center rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3 py-2">
              <span className="tabular text-[20px] font-semibold leading-none text-foreground">{secondsLeft}</span>
              <span className="mt-1 text-[9px] uppercase tracking-[0.1em] text-muted-foreground">seg</span>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-brand/10 text-[16px] font-semibold text-brand">
              {trip.passenger.name?.charAt(0).toUpperCase() || 'P'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px] font-semibold text-foreground">{trip.passenger.name || 'Pasajero'}</p>
              <div className="mt-0.5 flex items-center gap-1">
                <Star className="h-3 w-3 fill-warning text-warning" />
                <span className="text-[11px] text-muted-foreground">{Number(trip.passenger.rating || 5).toFixed(1)}</span>
                <span className="text-[11px] text-muted-foreground/50">·</span>
                <span className="text-[11px] text-muted-foreground">{distance(trip.distance_to_pickup)} a la recogida</span>
              </div>
            </div>
            <div className="text-right">
              <p className="tabular text-[20px] font-semibold leading-none text-brand">{money(trip.price)}</p>
              <p className="mt-1 text-[9.5px] uppercase tracking-[0.08em] text-muted-foreground">tarifa est.</p>
            </div>
          </div>

          <div className="space-y-2.5 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-3.5">
            <div className="flex items-start gap-3">
              <span className="mt-1 flex h-2.5 w-2.5 shrink-0 rounded-full bg-brand" />
              <div className="min-w-0 flex-1">
                <p className="text-[10px] uppercase tracking-[0.08em] text-muted-foreground/70">Recogida</p>
                <p className="mt-0.5 text-[12.5px] font-medium leading-snug text-foreground">{trip.origin.address}</p>
              </div>
            </div>
            <div className="ml-[4px] h-2.5 w-px bg-white/10" />
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
              <div className="min-w-0 flex-1">
                <p className="text-[10px] uppercase tracking-[0.08em] text-muted-foreground/70">Destino</p>
                <p className="mt-0.5 text-[12.5px] font-medium leading-snug text-foreground">{trip.destination.address}</p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center gap-4 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1">
              <Navigation className="h-3 w-3" />
              {trip.trip_distance.toFixed(1)} km de viaje
            </span>
            <span className="h-1 w-1 rounded-full bg-white/20" />
            <span className="flex items-center gap-1">
              <Clock3 className="h-3 w-3" />
              {Math.round(trip.trip_duration)} min
            </span>
            <span className="h-1 w-1 rounded-full bg-white/20" />
            <span>{trip.vehicle_type === 'premium' ? 'Premium' : trip.vehicle_type === 'comfort' ? 'Comfort' : 'Económico'}</span>
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={onReject}
              disabled={processing}
              className="pressable flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl border border-white/[0.07] bg-white/[0.04] text-[13.5px] font-semibold text-foreground disabled:opacity-50"
            >
              <X className="h-4 w-4" />
              Rechazar
            </button>
            <button
              type="button"
              onClick={onAccept}
              disabled={processing}
              className="pressable flex h-14 flex-[1.6] items-center justify-center gap-2 rounded-2xl bg-brand text-[14px] font-semibold text-brand-foreground shadow-brand disabled:opacity-60"
            >
              {processing ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand-foreground/30 border-t-brand-foreground" />
              ) : (
                <Check className="h-4 w-4" strokeWidth={2.6} />
              )}
              Aceptar viaje
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  )
}
