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

      <div className="relative z-20 -mt-6 flex min-h-0 flex-1 flex-col overflow-hidden rounded-t-[28px] border-t border-white/[0.07] bg-background">
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-white/15" />
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 pb-5 pt-3 no-scrollbar">
          {passenger ? (
            <div className="flex items-center gap-3.5 rounded-2xl border border-white/[0.07] bg-card px-4 py-4">
              <Avatar name={passenger.name} size={52} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold text-foreground">{passenger.name}</p>
                <div className="mt-1 flex items-center gap-2">
                  <RatingStars value={passenger.rating || 5} size={12} />
                  <span className="text-[11px] text-muted-foreground">{Number(passenger.rating || 5).toFixed(1)}</span>
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">Pasajero verificado</p>
              </div>
              <div className="flex gap-2">
                <a
                  href={`tel:${passenger.phone}`}
                  aria-label="Llamar al pasajero"
                  className="pressable flex h-11 w-11 items-center justify-center rounded-full bg-brand text-brand-foreground"
                >
                  <Phone className="h-[18px] w-[18px]" />
                </a>
                <button
                  type="button"
                  onClick={() => void openExternal(`sms:${passenger.phone}`)}
                  aria-label="Enviar mensaje"
                  className="pressable flex h-11 w-11 items-center justify-center rounded-full bg-white/[0.06] text-foreground"
                >
                  <MessagesSquare className="h-[18px] w-[18px]" />
                </button>
              </div>
            </div>
          ) : null}

          <div className="space-y-2.5 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-4">
            <div className="flex items-start gap-3">
              <span className="mt-1 flex h-2.5 w-2.5 shrink-0 rounded-full bg-brand" />
              <div className="min-w-0 flex-1">
                <p className="text-[10px] uppercase tracking-[0.08em] text-muted-foreground/70">Recogida</p>
                <p className="mt-0.5 text-[13px] font-medium leading-snug text-foreground">{trip.origin.address}</p>
              </div>
              {phase === 'dropoff' ? <CheckCircle2 className="mt-0.5 h-4 w-4 text-brand" /> : null}
            </div>
            <div className="ml-[4px] h-3 w-px bg-white/10" />
            <div className="flex items-start gap-3">
              <MapPin className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${phase === 'dropoff' ? 'text-brand' : 'text-muted-foreground'}`} />
              <div className="min-w-0 flex-1">
                <p className="text-[10px] uppercase tracking-[0.08em] text-muted-foreground/70">Destino</p>
                <p className="mt-0.5 text-[13px] font-medium leading-snug text-foreground">{trip.destination.address}</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-2 py-3">
            <div className="text-center">
              <p className="text-[10px] uppercase tracking-[0.08em] text-muted-foreground/70">Distancia</p>
              <p className="tabular mt-1 text-[13px] font-semibold text-foreground">{formatDistance(trip.distance_km)}</p>
            </div>
            <div className="text-center">
              <p className="text-[10px] uppercase tracking-[0.08em] text-muted-foreground/70">Duración</p>
              <p className="tabular mt-1 text-[13px] font-semibold text-foreground">{Math.round(trip.duration_minutes)} min</p>
            </div>
            <div className="text-center">
              <p className="text-[10px] uppercase tracking-[0.08em] text-muted-foreground/70">Tarifa</p>
              <p className="tabular mt-1 text-[13px] font-semibold text-brand">{money(trip.price)}</p>
            </div>
          </div>

          {phase === 'pickup' ? (
            <ActionButton fullWidth loading={arriving} icon={<CheckCircle2 className="h-4 w-4" />} onClick={() => void arrive()}>
              Llegué al punto de recogida
            </ActionButton>
          ) : (
            <ActionButton fullWidth icon={<CheckCircle2 className="h-4 w-4" />} onClick={() => setConfirmOpen(true)}>
              Completar viaje
            </ActionButton>
          )}

          <div className="flex gap-2">
            <ActionButton variant="secondary" size="md" fullWidth onClick={() => void share()} icon={<Share2 className="h-4 w-4" />}>
              Compartir
            </ActionButton>
            <ActionButton
              variant="outline"
              size="md"
              fullWidth
              onClick={() => {
                const point = phase === 'pickup' ? trip.origin : trip.destination
                void openExternal(`https://www.google.com/maps/dir/?api=1&destination=${point.lat},${point.lng}`)
              }}
              icon={<Navigation className="h-4 w-4" />}
            >
              Navegar
            </ActionButton>
          </div>
        </div>
      </div>

      <Sheet
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="¿Completar viaje?"
        description="Confirma que llegaste al destino y el pasajero descendió del vehículo."
        footer={
          <div className="flex gap-3">
            <ActionButton variant="outline" fullWidth onClick={() => setConfirmOpen(false)}>
              Cancelar
            </ActionButton>
            <ActionButton
              fullWidth
              onClick={() => {
                setConfirmOpen(false)
                onComplete()
              }}
            >
              Sí, completar
            </ActionButton>
          </div>
        }
      >
        <div className="flex flex-col items-center rounded-3xl border border-brand/20 bg-brand/[0.06] px-5 py-5 text-center">
          <Clock3 className="h-6 w-6 text-brand" />
          <p className="mt-2 text-[11px] uppercase tracking-[0.1em] text-muted-foreground">Cobro del viaje</p>
          <p className="tabular mt-1 text-[30px] font-semibold leading-none text-foreground">{money(trip.price)}</p>
          <p className="mt-2 text-[11.5px] text-muted-foreground">El pasajero deberá pagarte este monto.</p>
        </div>
      </Sheet>

      <CancelTripSheet
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onConfirm={(reason) => void cancelTrip(reason)}
        isDriver
        loading={cancelling}
      />
    </div>
  )
}
