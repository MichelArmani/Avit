'use client'

import { AnimatePresence, motion } from 'framer-motion'
import { Clock3, Home, UserRound } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'

import { BottomNav, type NavItem } from '@/components/ui-kit/bottom-nav'
import { BookingScreen } from '@/components/passenger/booking-screen'
import { HomeScreen } from '@/components/passenger/home-screen'
import { ProfileScreen } from '@/components/passenger/profile-screen'
import { TripHistoryScreen } from '@/components/passenger/trip-history-screen'
import { TripTracking } from '@/components/passenger/trip-tracking'
import { useBackHandler } from '@/hooks/use-back-handler'
import { usePolling } from '@/hooks/use-polling'
import { tripsApi } from '@/lib/api'
import { TRIP_POLL_INTERVAL_MS } from '@/lib/config'
import { useAppStore } from '@/lib/store'
import type { ActiveTrip, FavoritePlace } from '@/lib/types'

type Tab = 'home' | 'history' | 'profile'

const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Inicio', icon: Home },
  { id: 'history', label: 'Actividad', icon: Clock3 },
  { id: 'profile', label: 'Cuenta', icon: UserRound },
]

function signature(trip: ActiveTrip | null): string {
  if (!trip) return 'none'
  return [
    trip.id,
    trip.status,
    trip.driver?.location?.lat ?? '',
    trip.driver?.location?.lng ?? '',
    trip.driver?.name ?? '',
    trip.passenger_payment_confirmed ? '1' : '0',
    trip.driver_payment_confirmed ? '1' : '0',
    trip.passenger_rated ? '1' : '0',
    trip.price,
  ].join('|')
}

export function PassengerApp() {
  const activeTrip = useAppStore((state) => state.activeTrip)
  const setActiveTrip = useAppStore((state) => state.setActiveTrip)
  const setRole = useAppStore((state) => state.setRole)
  const [tab, setTab] = useState<Tab>('home')
  const [bookingOpen, setBookingOpen] = useState(false)
  const [preset, setPreset] = useState<FavoritePlace | null>(null)
  const [checking, setChecking] = useState(true)

  const syncTrip = useCallback(async () => {
    const result = await tripsApi.getCurrentTrip()
    if (!result.ok) return
    const current = useAppStore.getState().activeTrip
    const next = result.data
    if (!next || next.status === 'completed' || next.status === 'cancelled') {
      if (current) {
        setActiveTrip(null)
        setTab('home')
        if (current.status !== 'completed') toast.success('Viaje finalizado')
      }
      return
    }
    if (signature(current) !== signature(next)) {
      setActiveTrip(next)
    }
  }, [setActiveTrip])

  useEffect(() => {
    let cancelled = false
    const fallback = setTimeout(() => {
      if (!cancelled) setChecking(false)
    }, 5000)
    const check = async () => {
      const result = await tripsApi.getCurrentTrip()
      if (cancelled) return
      if (result.ok && result.data && result.data.status !== 'completed' && result.data.status !== 'cancelled') {
        setActiveTrip(result.data)
      }
      clearTimeout(fallback)
      setChecking(false)
    }
    void check()
    return () => {
      cancelled = true
      clearTimeout(fallback)
    }
  }, [setActiveTrip])

  usePolling(syncTrip, TRIP_POLL_INTERVAL_MS, Boolean(activeTrip))

  const closeBooking = useCallback(() => {
    setBookingOpen(false)
    setPreset(null)
  }, [])

  useBackHandler(() => {
    if (bookingOpen) {
      closeBooking()
      return true
    }
    if (activeTrip) {
      toast.info('Completa o cancela tu viaje para salir')
      return true
    }
    if (tab !== 'home') {
      setTab('home')
      return true
    }
    return false
  })

  const openBooking = (favorite?: FavoritePlace) => {
    setPreset(favorite ?? null)
    setBookingOpen(true)
  }

  const switchToDriver = () => {
    setRole('driver')
  }

  if (checking) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center bg-background">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand/25 border-t-brand" />
      </div>
    )
  }

  return (
    <div className="flex h-dvh max-h-dvh w-full flex-col overflow-hidden bg-background">
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          {activeTrip ? (
            <motion.div
              key="tracking"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="flex min-h-0 flex-1 flex-col"
            >
              <TripTracking onFinished={() => setTab('home')} />
            </motion.div>
          ) : bookingOpen ? (
            <motion.div
              key="booking"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.22 }}
              className="flex min-h-0 flex-1 flex-col"
            >
              <BookingScreen onClose={closeBooking} initialDestination={preset} />
            </motion.div>
          ) : (
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="flex min-h-0 flex-1 flex-col"
            >
              {tab === 'home' ? (
                <HomeScreen onBook={openBooking} onOpenHistory={() => setTab('history')} onSwitchToDriver={switchToDriver} />
              ) : tab === 'history' ? (
                <TripHistoryScreen onBook={() => openBooking()} />
              ) : (
                <ProfileScreen onSwitchToDriver={switchToDriver} />
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {!activeTrip && !bookingOpen ? <BottomNav items={NAV_ITEMS} active={tab} onChange={(id) => setTab(id as Tab)} /> : null}
    </div>
  )
}
