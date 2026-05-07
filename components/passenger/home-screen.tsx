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

      <div className="relative z-20 -mt-6 flex max-h-[64%] min-h-0 flex-col overflow-y-auto rounded-t-[28px] border-t border-white/[0.07] bg-background px-5 pb-5 pt-2 no-scrollbar">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/15" />

        <motion.button
          type="button"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          onClick={() => onBook()}
          className="pressable group flex w-full items-center gap-3.5 rounded-3xl border border-white/[0.07] bg-card px-4 py-4 text-left transition-colors hover:border-brand/30"
        >
          <span className="brand-gradient flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-brand-foreground shadow-brand">
            <MapPin className="h-5 w-5" strokeWidth={2.2} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-semibold tracking-[-0.02em] text-foreground">¿A dónde vamos?</span>
            <span className="mt-0.5 block text-[11.5px] text-muted-foreground">Pide un viaje en segundos</span>
          </span>
          <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-brand" />
        </motion.button>

        {denied ? (
          <div className="mt-3 rounded-2xl border border-warning/25 bg-warning/[0.07] px-4 py-3">
            <p className="text-[12px] font-medium text-warning">Activa la ubicación para que podamos recogerte</p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
              Revisa los permisos de Avit en los ajustes del teléfono y vuelve a intentarlo.
            </p>
            <button
              type="button"
              onClick={() => void refreshLocation()}
              className="mt-2 text-[11.5px] font-semibold text-brand"
            >
              Reintentar
            </button>
          </div>
        ) : null}

        {savedPlaces.length > 0 ? (
          <div className="mt-5">
            <SectionLabel>Guardados</SectionLabel>
            <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 no-scrollbar">
              {savedPlaces.map((place) => (
                <button
                  key={place.id}
                  type="button"
                  onClick={() => onBook(place)}
                  className="pressable flex shrink-0 items-center gap-2 rounded-2xl border border-white/[0.06] bg-white/[0.03] px-3.5 py-2.5"
                >
                  <MapPin className="h-3.5 w-3.5 text-brand" />
                  <span className="text-[12px] font-medium text-foreground">{place.name}</span>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <div className="mt-5">
          <SectionLabel
            action={
              recent.length > 0 ? (
                <button type="button" onClick={onOpenHistory} className="text-[11px] font-medium text-brand">
                  Ver todo
                </button>
              ) : null
            }
          >
            Actividad reciente
          </SectionLabel>
          {loadingRecent ? (
            <div className="space-y-2">
              <Skeleton className="h-[62px] rounded-2xl" />
              <Skeleton className="h-[62px] rounded-2xl" />
            </div>
          ) : recent.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/[0.08] px-4 py-5 text-center">
              <p className="text-[12.5px] font-medium text-foreground">Tu primer viaje te espera</p>
              <p className="mt-1 text-[11px] text-muted-foreground">Cuando viajes, verás aquí tu historial.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {recent.map((trip) => (
                <button
                  key={trip.trip_id}
                  type="button"
                  onClick={onOpenHistory}
                  className="pressable flex w-full items-center gap-3 rounded-2xl border border-white/[0.06] bg-card/60 px-3.5 py-3 text-left"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.05] text-muted-foreground">
                    <Clock3 className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium text-foreground">{shortAddress(trip.destination_address)}</span>
                    <span className="mt-0.5 block text-[11px] text-muted-foreground">
                      {formatDate(trip.created_at)} · {trip.status === 'completed' ? 'Completado' : trip.status === 'cancelled' ? 'Cancelado' : 'En curso'}
                    </span>
                  </span>
                  <span className="tabular text-[13px] font-semibold text-foreground">{money(trip.total_price)}</span>
                  <ChevronRight className="h-4 w-4 text-muted-foreground/50" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2">
          <div className="rounded-2xl border border-white/[0.06] bg-card/50 p-3.5">
            <ShieldCheck className="h-4 w-4 text-brand" />
            <p className="mt-2 text-[12px] font-semibold text-foreground">Viajes seguros</p>
            <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted-foreground">Conductores verificados y rastreo en vivo.</p>
          </div>
          <div className="rounded-2xl border border-white/[0.06] bg-card/50 p-3.5">
            <Star className="h-4 w-4 text-warning" />
            <p className="mt-2 text-[12px] font-semibold text-foreground">Califica siempre</p>
            <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted-foreground">Tu opinión mejora la comunidad.</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onSwitchToDriver}
          className="pressable mt-3 flex w-full items-center gap-3 rounded-2xl border border-brand/20 bg-brand/[0.05] px-4 py-3.5 text-left"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-brand-foreground">
            <CarFront className="h-4 w-4" />
          </span>
          <span className="flex-1">
            <span className="block text-[12.5px] font-semibold text-foreground">¿Conduces? Gana con Avit</span>
            <span className="block text-[10.5px] text-muted-foreground">Cambia a conductor cuando quieras.</span>
          </span>
          <ChevronRight className="h-4 w-4 text-brand" />
        </button>
      </div>

      <NotificationsSheet open={notificationsOpen} onClose={() => setNotificationsOpen(false)} />
    </div>
  )
}
