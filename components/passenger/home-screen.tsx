'use client'

import { motion } from 'framer-motion'
import { AlertTriangle, ArrowRight, Bell, CarFront, ChevronRight, Clock3, MapPin, RefreshCw, ShieldCheck, Star } from 'lucide-react'
import { useEffect, useState } from 'react'

import { MapView } from '@/components/map/map-view'
import { NotificationsSheet } from '@/components/modals/notifications-sheet'
import { Avatar } from '@/components/ui-kit/avatar'
import { SectionLabel, Skeleton } from '@/components/ui-kit/display'
import { tripsApi } from '@/lib/api'
import { formatDate, firstName, greeting, money, shortAddress } from '@/lib/format'
import { useAppStore } from '@/lib/store'
import type { FavoritePlace, TripHistoryItem } from '@/lib/types'

export function HomeScreen({
  onBook,
  onOpenHistory,
  onSwitchToDriver,
}: {
  onBook: (preset?: FavoritePlace) => void
  onOpenHistory: () => void
  onSwitchToDriver: () => void
}) {
  const user = useAppStore((state) => state.user)
  const location = useAppStore((state) => state.location)
  const locationLabel = useAppStore((state) => state.locationLabel)
  const locationStatus = useAppStore((state) => state.locationStatus)
  const refreshLocation = useAppStore((state) => state.refreshLocation)
  const favorites = useAppStore((state) => state.favorites)
  const unread = useAppStore((state) => state.unreadNotifications)
  const [recent, setRecent] = useState<TripHistoryItem[]>([])
  const [loadingRecent, setLoadingRecent] = useState(true)
  const [notificationsOpen, setNotificationsOpen] = useState(false)

  const savedPlaces = favorites.filter((place) => place.coordinates)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      const result = await tripsApi.getHistory(0, 3)
      if (cancelled) return
      if (result.ok) setRecent(result.data?.trips ?? [])
      setLoadingRecent(false)
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (locationStatus === 'idle') void refreshLocation()
  }, [locationStatus, refreshLocation])

  const locating = locationStatus === 'locating'
  const denied = locationStatus === 'denied' || locationStatus === 'error'

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="relative min-h-[250px] flex-1">
        <MapView
          currentLocation={location}
          onLocate={() => void refreshLocation()}
          locating={locating}
          paddingBottom={40}
          attributionClassName="bottom-24 left-3"
        />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-background via-background/70 to-transparent" />
        <header className="safe-top absolute inset-x-0 top-0 flex items-center justify-between px-5 pt-3">
          <div className="flex items-center gap-3">
            <Avatar name={user?.full_name ?? 'Avit'} src={user?.profile_image} size={42} ring />
            <div>
              <p className="text-[11px] text-muted-foreground">{greeting()}</p>
              <h1 className="text-[17px] font-semibold leading-tight tracking-[-0.02em] text-foreground">
                {firstName(user?.full_name)}
              </h1>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setNotificationsOpen(true)}
            aria-label="Notificaciones"
            className="pressable relative flex h-11 w-11 items-center justify-center rounded-full border border-white/[0.08] bg-card/90 text-foreground backdrop-blur"
          >
            <Bell className="h-[18px] w-[18px]" />
            {unread > 0 ? (
              <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[9px] font-bold text-brand-foreground">
                {unread > 9 ? '9+' : unread}
              </span>
            ) : null}
          </button>
        </header>
        <div className="absolute inset-x-4 bottom-9 z-10">
          <button
            type="button"
            onClick={() => void refreshLocation()}
            className="glass pressable flex w-full items-center gap-2.5 rounded-full px-4 py-2.5 text-left"
          >
            <span className={`flex h-2 w-2 shrink-0 rounded-full ${denied ? 'bg-warning' : locating ? 'animate-pulse bg-muted-foreground' : 'bg-brand'}`} />
            <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-foreground">
              {locating ? 'Obteniendo tu ubicación…' : denied ? 'Ubicación no disponible' : shortAddress(locationLabel)}
            </span>
            {denied ? <AlertTriangle className="h-3.5 w-3.5 text-warning" /> : <RefreshCw className="h-3.5 w-3.5 text-muted-foreground" />}
          </button>
        </div>
      </div>
