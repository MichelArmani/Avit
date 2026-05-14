'use client'

import { AnimatePresence, motion } from 'framer-motion'
import { Clock3, Home, Star, UserRound, Wallet } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'

import { ActiveDriverTrip } from '@/components/driver/active-driver-trip'
import { DriverHistoryScreen } from '@/components/driver/driver-history-screen'
import { DriverHomeScreen } from '@/components/driver/driver-home-screen'
import { DriverProfileScreen } from '@/components/driver/driver-profile-screen'
import { EarningsScreen } from '@/components/driver/earnings-screen'
import { TripRequestCard } from '@/components/driver/trip-request-card'
import { DriverPaymentSheet } from '@/components/modals/driver-payment-sheet'
import { RatingSheet } from '@/components/modals/rating-sheet'
import { ActionButton } from '@/components/ui-kit/button'
import { Avatar } from '@/components/ui-kit/avatar'
import { BottomNav, type NavItem } from '@/components/ui-kit/bottom-nav'
import { useBackHandler } from '@/hooks/use-back-handler'
import { usePolling } from '@/hooks/use-polling'
import { driverApi } from '@/lib/api'
import {
  AVAILABLE_TRIPS_POLL_INTERVAL_MS,
  DRIVER_LOCATION_INTERVAL_MS,
  PLATFORM_COMMISSION,
  TRIP_POLL_INTERVAL_MS,
} from '@/lib/config'
import { money } from '@/lib/format'
import { hapticSuccess, getCurrentPosition } from '@/lib/platform'
import { useAppStore } from '@/lib/store'
import type { ActiveTrip } from '@/lib/types'

type DriverTab = 'home' | 'earnings' | 'history' | 'profile'

const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Inicio', icon: Home },
  { id: 'earnings', label: 'Ganancias', icon: Wallet },
  { id: 'history', label: 'Historial', icon: Clock3 },
  { id: 'profile', label: 'Cuenta', icon: UserRound },
]

function signature(trip: ActiveTrip | null): string {
  if (!trip) return 'none'
  return [
    trip.id,
    trip.status,
    trip.driver_payment_confirmed ? '1' : '0',
    trip.passenger_payment_confirmed ? '1' : '0',
    trip.driver_rated ? '1' : '0',
    trip.price,
  ].join('|')
}

function PaymentStage({ onOpenPayment }: { onOpenPayment: () => void }) {
  const trip = useAppStore((state) => state.activeTrip)
  if (!trip) return null
  const confirmed = Boolean(trip.driver_payment_confirmed)
  const net = trip.price * (1 - PLATFORM_COMMISSION)

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto bg-background px-6 py-8">
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className={`flex h-20 w-20 items-center justify-center rounded-full ${confirmed ? 'bg-brand/15 text-brand' : 'bg-brand text-brand-foreground'}`}
      >
        <Wallet className="h-8 w-8" />
      </motion.div>
      <h1 className="mt-4 text-[24px] font-semibold tracking-[-0.03em] text-foreground">
        {confirmed ? 'Esperando al pasajero' : 'Cobra tu viaje'}
      </h1>
      <p className="mt-2 max-w-[280px] text-center text-[12.5px] leading-relaxed text-muted-foreground">
        {confirmed
          ? 'Ya confirmaste el pago. El pasajero debe confirmar para cerrar el viaje.'
          : 'Recibe el pago del pasajero y confirma el cobro para finalizar.'}
      </p>

      <div className="mt-6 w-full max-w-[320px] rounded-3xl border border-white/[0.06] bg-card px-5 py-5">
        <p className="text-center text-[11px] uppercase tracking-[0.12em] text-muted-foreground">Monto a cobrar</p>
        <p className="tabular mt-1 text-center text-[34px] font-semibold leading-none text-foreground">{money(trip.price)}</p>
        <div className="mt-4 flex items-center gap-3 rounded-2xl bg-white/[0.03] px-3 py-2.5">
          <Avatar name={trip.passenger?.name ?? 'Pasajero'} size={36} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] font-medium text-foreground">{trip.passenger?.name ?? 'Pasajero'}</p>
            <p className="text-[10.5px] text-muted-foreground">Ganancia neta estimada {money(net)}</p>
          </div>
        </div>
      </div>

      <div className="mt-5 w-full max-w-[320px] space-y-2">
        <ActionButton fullWidth onClick={onOpenPayment} disabled={confirmed}>
          {confirmed ? 'Pago confirmado' : 'Confirmar cobro'}
        </ActionButton>
        <p className="text-center text-[10.5px] text-muted-foreground/70">
          Comisión de plataforma aplicada al finalizar.
        </p>
      </div>
    </div>
  )
}

export function DriverApp() {
  const isOnline = useAppStore((state) => state.isOnline)
  const profile = useAppStore((state) => state.driverProfile)
  const setDriverProfile = useAppStore((state) => state.setDriverProfile)
  const activeTrip = useAppStore((state) => state.activeTrip)
  const pendingTrip = useAppStore((state) => state.pendingTrip)
  const setActiveTrip = useAppStore((state) => state.setActiveTrip)
  const setPendingTrip = useAppStore((state) => state.setPendingTrip)
  const setAvailableTrips = useAppStore((state) => state.setAvailableTrips)
  const setLocation = useAppStore((state) => state.setLocation)
  const [tab, setTab] = useState<DriverTab>('home')
  const [accepting, setAccepting] = useState(false)
  const [rejecting, setRejecting] = useState(false)
  const [paymentOpen, setPaymentOpen] = useState(false)
  const [ratingOpen, setRatingOpen] = useState(false)
  const [ratingDismissed, setRatingDismissed] = useState(false)
  const [initialCheck, setInitialCheck] = useState(true)
  const [profileChecked, setProfileChecked] = useState(Boolean(profile))
  const [profileError, setProfileError] = useState<string | null>(null)
  const [profileReload, setProfileReload] = useState(0)

  const phase: 'pickup' | 'dropoff' = activeTrip?.status === 'in_progress' ? 'dropoff' : 'pickup'

  const syncTrip = useCallback(async () => {
    const result = await driverApi.getCurrentTrip()
    if (!result.ok) return
    const next = result.data
    const current = useAppStore.getState().activeTrip
    if (!next || next.status === 'completed' || next.status === 'cancelled') {
      if (current) {
        setActiveTrip(null)
        setPaymentOpen(false)
        setRatingOpen(false)
        toast.success('Viaje finalizado')
      }
      return
    }
    if (signature(current) !== signature(next)) setActiveTrip(next)
  }, [setActiveTrip])

  useEffect(() => {
    let cancelled = false
    const fallback = setTimeout(() => {
      if (!cancelled) setInitialCheck(false)
    }, 5000)
    const check = async () => {
      const result = await driverApi.getCurrentTrip()
      if (cancelled) return
      if (result.ok && result.data && result.data.status !== 'completed' && result.data.status !== 'cancelled') {
        setActiveTrip(result.data)
      }
      clearTimeout(fallback)
      setInitialCheck(false)
    }
    void check()
    return () => {
      cancelled = true
      clearTimeout(fallback)
    }
  }, [setActiveTrip])

  useEffect(() => {
    if (profile) {
      setProfileChecked(true)
      return
    }
    let cancelled = false
    setProfileChecked(false)
    setProfileError(null)
    void driverApi.getProfile().then((result) => {
      if (cancelled) return
      if (result.ok) {
        setDriverProfile(result.data)
        setProfileChecked(true)
        return
      }
      setProfileError(result.error)
      setProfileChecked(true)
    })
    return () => {
      cancelled = true
    }
  }, [profile, profileReload, setDriverProfile])

  usePolling(syncTrip, TRIP_POLL_INTERVAL_MS, Boolean(activeTrip))

  useEffect(() => {
    if (activeTrip?.status === 'pending_payment' && !activeTrip.driver_payment_confirmed) {
      setPaymentOpen(true)
    }
  }, [activeTrip?.status, activeTrip?.driver_payment_confirmed])

  useEffect(() => {
    if (activeTrip?.status === 'waiting_for_rating' && !activeTrip.driver_rated && !ratingDismissed) {
      setRatingOpen(true)
    }
  }, [activeTrip?.status, activeTrip?.driver_rated, ratingDismissed])

  usePolling(
    async () => {
      const result = await driverApi.getAvailableTrips()
      if (!result.ok) return
      const trips = result.data.trips
      setAvailableTrips(trips)
      const current = useAppStore.getState().pendingTrip
      if (!current && trips.length > 0) {
        setPendingTrip(trips[0])
        return
      }
      if (current && (trips.length === 0 || !trips.some((trip) => trip.trip_id === current.trip_id))) {
        setPendingTrip(null)
      }
    },
    AVAILABLE_TRIPS_POLL_INTERVAL_MS,
    isOnline && !activeTrip && Boolean(profile),
  )

  usePolling(
    async () => {
      const position = await getCurrentPosition()
      if (!position.point) return
      setLocation(position.point)
      await driverApi.updateLocation(position.point.lat, position.point.lng)
    },
    DRIVER_LOCATION_INTERVAL_MS,
    isOnline,
  )

  const acceptTrip = async () => {
    const request = useAppStore.getState().pendingTrip
    if (!request || accepting) return
    setAccepting(true)
    const result = await driverApi.acceptTrip(request.trip_id)
    setAccepting(false)
    if (!result.ok || !result.data) {
      toast.error(result.ok ? 'El viaje ya no está disponible' : result.error)
      setPendingTrip(null)
      return
    }
    setActiveTrip(result.data)
    setPendingTrip(null)
    setAvailableTrips([])
    setTab('home')
    void hapticSuccess()
    toast.success('Viaje aceptado')
  }

  const rejectTrip = async () => {
    const request = useAppStore.getState().pendingTrip
    if (!request || rejecting) return
    setRejecting(true)
    await driverApi.rejectTrip(request.trip_id)
    setRejecting(false)
    setPendingTrip(null)
  }

  const arrive = async () => {
    if (!activeTrip) return
    const result = await driverApi.startTrip(activeTrip.id)
    if (!result.ok || !result.data) {
      toast.error(result.ok ? 'No pudimos iniciar el viaje' : result.error)
      return
    }
    setActiveTrip(result.data)
    void hapticSuccess()
    toast.success('Viaje iniciado')
  }

  const complete = async () => {
    if (!activeTrip) return
    const result = await driverApi.completeTrip(activeTrip.id)
    if (!result.ok) {
      toast.error(result.error)
      return
    }
    setActiveTrip({ ...activeTrip, status: 'pending_payment' })
    toast.success('Viaje completado. Confirma el cobro.')
  }

  useBackHandler(() => {
    if (pendingTrip) return true
    if (activeTrip) {
      toast.info('Termina el viaje en curso para salir')
      return true
    }
    if (tab !== 'home') {
      setTab('home')
      return true
    }
    return false
  })

  if (initialCheck) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center bg-background">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand/25 border-t-brand" />
      </div>
    )
  }

  if (!profileChecked) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center bg-background">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand/25 border-t-brand" />
      </div>
    )
  }

  if (!profile && profileError) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 bg-background px-8 text-center">
        <p className="text-[15px] font-semibold text-foreground">No pudimos cargar tu perfil</p>
        <p className="max-w-[270px] text-[12px] leading-relaxed text-muted-foreground">{profileError}</p>
        <button
          type="button"
          onClick={() => setProfileReload((value) => value + 1)}
          className="rounded-full bg-brand px-5 py-2.5 text-[12.5px] font-semibold text-brand-foreground"
        >
          Reintentar
        </button>
      </div>
    )
  }

  if (!profile) {
    return <DriverProfileScreen />
  }

  const showTrip = Boolean(activeTrip)
  const showRequest = Boolean(pendingTrip && isOnline && !activeTrip)

  return (
    <div className="flex h-dvh max-h-dvh w-full flex-col overflow-hidden bg-background">
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        {showTrip && activeTrip ? (
          activeTrip.status === 'pending_payment' ? (
            <PaymentStage onOpenPayment={() => setPaymentOpen(true)} />
          ) : activeTrip.status === 'waiting_for_rating' ? (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-brand/10 text-brand">
                <Star className="h-7 w-7" />
              </div>
              <h2 className="mt-4 text-[20px] font-semibold text-foreground">Califica al pasajero</h2>
              <p className="mt-1.5 max-w-[270px] text-[12px] leading-relaxed text-muted-foreground">
                Cierra el viaje calificando a {activeTrip.passenger?.name ?? 'tu pasajero'}.
              </p>
              <ActionButton className="mt-4" size="md" onClick={() => setRatingOpen(true)}>
                Calificar
              </ActionButton>
            </div>
          ) : (
            <ActiveDriverTrip phase={phase} onArrive={arrive} onComplete={complete} />
          )
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="flex min-h-0 flex-1 flex-col"
            >
              {tab === 'home' ? (
                <DriverHomeScreen onOpenProfile={() => setTab('profile')} onSelectTrip={(trip) => setPendingTrip(trip)} />
              ) : tab === 'earnings' ? (
                <EarningsScreen />
              ) : tab === 'history' ? (
                <DriverHistoryScreen />
              ) : (
                <DriverProfileScreen />
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </div>

      {!showTrip && !showRequest ? <BottomNav items={NAV_ITEMS} active={tab} onChange={(id) => setTab(id as DriverTab)} /> : null}

      <AnimatePresence>
        {showRequest && pendingTrip ? (
          <TripRequestCard
            key={pendingTrip.trip_id}
            trip={pendingTrip}
            onAccept={() => void acceptTrip()}
            onReject={() => void rejectTrip()}
            processing={accepting || rejecting}
          />
        ) : null}
      </AnimatePresence>

      {activeTrip ? (
        <>
          <DriverPaymentSheet
            open={paymentOpen}
            onClose={() => setPaymentOpen(false)}
            trip={activeTrip}
            onConfirmed={(status) => {
              setActiveTrip({
                ...activeTrip,
                driver_payment_confirmed: true,
                status: status === 'waiting_for_rating' ? 'waiting_for_rating' : 'pending_payment',
              })
            }}
          />
          <RatingSheet
            open={ratingOpen}
            onClose={() => {
              setRatingOpen(false)
              setRatingDismissed(true)
            }}
            tripId={activeTrip.id}
            name={activeTrip.passenger?.name ?? 'Pasajero'}
            mode="driver"
            onRated={() => {
              setRatingOpen(false)
              setRatingDismissed(false)
              setActiveTrip(null)
              setPaymentOpen(false)
              toast.success('Viaje cerrado')
            }}
          />
        </>
      ) : null}
    </div>
  )
}
