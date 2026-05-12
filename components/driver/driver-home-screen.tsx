'use client'

import { motion } from 'framer-motion'
import {
  ArrowUpRight,
  Bell,
  CarFront,
  CheckCircle2,
  MapPin,
  Navigation,
  Power,
  Search,
  ShieldAlert,
  Star,
  Timer,
  TrendingUp,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { MapView } from '@/components/map/map-view'
import { NotificationsSheet } from '@/components/modals/notifications-sheet'
import { Avatar } from '@/components/ui-kit/avatar'
import { ActionButton } from '@/components/ui-kit/button'
import { Pill, SectionLabel } from '@/components/ui-kit/display'
import { driverApi } from '@/lib/api'
import { distance, money, firstName, greeting } from '@/lib/format'
import { useAppStore } from '@/lib/store'
import type { AvailableTrip, DriverEarnings } from '@/lib/types'

function sessionLabel(startedAt: number | null): string {
  if (!startedAt) return '0m'
  const minutes = Math.max(0, Math.floor((Date.now() - startedAt) / 60000))
  if (minutes < 60) return `${minutes}m`
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`
}

export function DriverHomeScreen({
  onOpenProfile,
  onSelectTrip,
}: {
  onOpenProfile: () => void
  onSelectTrip: (trip: AvailableTrip) => void
}) {
  const user = useAppStore((state) => state.user)
  const profile = useAppStore((state) => state.driverProfile)
  const isOnline = useAppStore((state) => state.isOnline)
  const onlineSince = useAppStore((state) => state.onlineSince)
  const location = useAppStore((state) => state.location)
  const locationLabel = useAppStore((state) => state.locationLabel)
  const locationStatus = useAppStore((state) => state.locationStatus)
  const refreshLocation = useAppStore((state) => state.refreshLocation)
  const setOnline = useAppStore((state) => state.setOnline)
  const availableTrips = useAppStore((state) => state.availableTrips)
  const unread = useAppStore((state) => state.unreadNotifications)
  const [earnings, setEarnings] = useState<DriverEarnings | null>(null)
  const [toggling, setToggling] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [, setTick] = useState(0)

  const complete = Boolean(
    profile?.vehicle_make && profile?.vehicle_model && profile?.vehicle_plate && profile?.pagomovil_phone && profile?.pagomovil_ci && profile?.pagomovil_bank,
  )
  const expired = Boolean(profile?.license_expiry && String(profile.license_expiry).slice(0, 10) < new Date().toISOString().slice(0, 10))

  useEffect(() => {
    if (locationStatus === 'idle') void refreshLocation()
  }, [locationStatus, refreshLocation])

  useEffect(() => {
    const timer = setInterval(() => setTick((value) => value + 1), 60000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      const result = await driverApi.getEarnings('today')
      if (!cancelled && result.ok) setEarnings(result.data)
    }
    void load()
    const timer = setInterval(load, 60000)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [isOnline])

  const toggleOnline = async () => {
    if (toggling) return
    if (!complete) {
      toast.error('Completa tu perfil para conectarte')
      onOpenProfile()
      return
    }
    if (expired) {
      toast.error('Tu licencia está vencida')
      onOpenProfile()
      return
    }
    setToggling(true)
    const result = await driverApi.toggleOnline()
    setToggling(false)
    if (!result.ok) {
      toast.error(result.error)
      return
    }
    setOnline(result.data.is_online)
    if (result.data.is_online) {
      void refreshLocation()
      toast.success('Estás en línea. Recibirás solicitudes.')
    } else {
      toast.info('Te desconectaste de los viajes')
    }
  }

  if (!complete) {
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto no-scrollbar">
        <div className="flex flex-1 flex-col justify-center px-6 py-10">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl border border-warning/25 bg-warning/[0.08] text-warning">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h1 className="mt-5 text-center text-[24px] font-semibold tracking-[-0.03em] text-foreground">Completa tu perfil</h1>
          <p className="mx-auto mt-2 max-w-[290px] text-center text-[12.5px] leading-relaxed text-muted-foreground">
            Para recibir viajes necesitamos los datos de tu vehículo, tu licencia vigente y tu Pago Móvil.
          </p>
          <div className="mt-6 space-y-2">
            {[
              { label: 'Licencia de conducir', done: Boolean(profile?.license_number) && !expired },
              { label: 'Datos del vehículo', done: Boolean(profile?.vehicle_make && profile?.vehicle_model && profile?.vehicle_plate) },
              { label: 'Pago Móvil', done: Boolean(profile?.pagomovil_phone && profile?.pagomovil_ci && profile?.pagomovil_bank) },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-3 rounded-2xl border border-white/[0.06] bg-card px-4 py-3">
                <span className={`flex h-7 w-7 items-center justify-center rounded-full ${item.done ? 'bg-brand/15 text-brand' : 'bg-white/[0.05] text-muted-foreground'}`}>
                  {item.done ? <CheckCircle2 className="h-4 w-4" /> : <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground" />}
                </span>
                <p className="flex-1 text-[13px] font-medium text-foreground">{item.label}</p>
                <p className={`text-[10.5px] font-medium ${item.done ? 'text-brand' : 'text-muted-foreground'}`}>{item.done ? 'Listo' : 'Pendiente'}</p>
              </div>
            ))}
          </div>
          <ActionButton className="mt-6" fullWidth onClick={onOpenProfile}>
            Completar mi perfil
          </ActionButton>
        </div>
      </div>
    )
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="relative min-h-[250px] flex-1">
        <MapView currentLocation={location} onLocate={() => void refreshLocation()} locating={locationStatus === 'locating'} paddingBottom={40} />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-background via-background/70 to-transparent" />
        <header className="safe-top absolute inset-x-0 top-0 flex items-center justify-between px-5 pt-3">
          <div className="flex items-center gap-3">
            <Avatar name={user?.full_name ?? 'Conductor'} src={user?.profile_image} size={42} ring />
            <div>
              <p className="text-[11px] text-muted-foreground">{greeting()}, {firstName(user?.full_name)}</p>
              <div className="mt-0.5 flex items-center gap-1.5">
                <Star className="h-3.5 w-3.5 fill-warning text-warning" />
                <span className="text-[13px] font-semibold text-foreground">
                  {Number(profile?.rating ?? user?.rating ?? 5).toFixed(1)}
                </span>
                <span className="text-[10.5px] text-muted-foreground">· {profile?.total_trips ?? 0} viajes</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setNotificationsOpen(true)}
            aria-label="Notificaciones"
            className="pressable relative flex h-11 w-11 items-center justify-center rounded-full border border-white/[0.08] bg-card/90 text-foreground backdrop-blur"
          >
            <Bell className="h-[18px] w-[18px]" />
            {unread > 0 ? <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-brand" /> : null}
          </button>
        </header>
        <div className="absolute inset-x-4 bottom-9 z-10">
          <div className="glass flex items-center gap-2.5 rounded-full px-4 py-2.5">
            <span className={`flex h-2 w-2 rounded-full ${isOnline ? 'animate-pulse bg-brand' : 'bg-muted-foreground'}`} />
            <span className="flex-1 truncate text-[12px] font-medium text-foreground">
              {isOnline ? 'En línea · recibiendo solicitudes' : 'Desconectado'}
            </span>
            <span className="max-w-[42%] truncate text-[10.5px] text-muted-foreground">{locationLabel ? locationLabel.split(',')[0] : 'Ubicación'}</span>
          </div>
        </div>
      </div>

      <div className="relative z-20 -mt-6 flex max-h-[64%] min-h-0 flex-col overflow-y-auto rounded-t-[28px] border-t border-white/[0.07] bg-background px-5 pb-5 pt-2 no-scrollbar">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/15" />

        <motion.button
          type="button"
          onClick={() => void toggleOnline()}
          disabled={toggling}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`w-full rounded-3xl border px-5 py-5 text-left transition-colors ${
            isOnline ? 'border-destructive/30 bg-destructive/[0.06]' : 'border-brand/30 bg-brand/[0.08]'
          }`}
        >
          <div className="flex items-center gap-4">
            <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${isOnline ? 'bg-destructive/15 text-destructive' : 'bg-brand text-brand-foreground'}`}>
              <Power className="h-5 w-5" strokeWidth={2.2} />
            </span>
            <div className="min-w-0 flex-1">
              <p className={`text-[17px] font-semibold tracking-[-0.02em] ${isOnline ? 'text-foreground' : 'text-foreground'}`}>
                {toggling ? 'Procesando…' : isOnline ? 'Desconectarse' : 'Conectarse a viajes'}
              </p>
              <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                {isOnline ? 'Deja de recibir solicitudes' : 'Empieza a ganar en minutos'}
              </p>
            </div>
            <div className={`flex h-7 w-12 items-center rounded-full p-1 transition-colors ${isOnline ? 'justify-end bg-brand' : 'justify-start bg-white/10'}`}>
              <span className={`h-5 w-5 rounded-full ${isOnline ? 'bg-brand-foreground' : 'bg-muted-foreground'}`} />
            </div>
          </div>
        </motion.button>

        <div className="mt-4 grid grid-cols-3 gap-2">
          <div className="rounded-2xl border border-white/[0.06] bg-card/70 px-3 py-3">
            <TrendingUp className="h-4 w-4 text-brand" />
            <p className="tabular mt-2 text-[17px] font-semibold text-foreground">{money(earnings?.driver_earnings ?? 0)}</p>
            <p className="mt-0.5 text-[10px] text-muted-foreground">Hoy</p>
          </div>
          <div className="rounded-2xl border border-white/[0.06] bg-card/70 px-3 py-3">
            <Navigation className="h-4 w-4 text-brand" />
            <p className="tabular mt-2 text-[17px] font-semibold text-foreground">{earnings?.total_trips ?? 0}</p>
            <p className="mt-0.5 text-[10px] text-muted-foreground">Viajes</p>
          </div>
          <div className="rounded-2xl border border-white/[0.06] bg-card/70 px-3 py-3">
            <Timer className="h-4 w-4 text-brand" />
            <p className="tabular mt-2 text-[17px] font-semibold text-foreground">{sessionLabel(isOnline ? onlineSince : null)}</p>
            <p className="mt-0.5 text-[10px] text-muted-foreground">Sesión</p>
          </div>
        </div>

        {isOnline && availableTrips.length > 0 ? (
          <div className="mt-5">
            <SectionLabel action={<Pill tone="brand">{availableTrips.length} cerca</Pill>}>Solicitudes disponibles</SectionLabel>
            <div className="space-y-2">
              {availableTrips.slice(0, 3).map((trip) => (
                <button
                  key={trip.trip_id}
                  type="button"
                  onClick={() => onSelectTrip(trip)}
                  className="pressable flex w-full items-center gap-3 rounded-2xl border border-white/[0.06] bg-card px-3.5 py-3 text-left"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
                    <MapPin className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-medium text-foreground">{trip.origin.address}</span>
                    <span className="mt-0.5 block truncate text-[10.5px] text-muted-foreground">
                      {distance(trip.distance_to_pickup)} hasta la recogida · {trip.pickup_eta_minutes} min
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="tabular block text-[13.5px] font-semibold text-brand">{money(trip.price)}</span>
                    <span className="text-[10px] text-muted-foreground">{trip.trip_distance.toFixed(1)} km</span>
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-muted-foreground/60" />
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {isOnline && availableTrips.length === 0 ? (
          <div className="mt-6 flex flex-col items-center rounded-3xl border border-dashed border-white/[0.08] px-5 py-7 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand/10 text-brand">
              <Search className="h-5 w-5" />
            </div>
            <p className="mt-3 text-[13.5px] font-semibold text-foreground">Esperando solicitudes</p>
            <p className="mt-1 max-w-[250px] text-[11.5px] leading-relaxed text-muted-foreground">
              Te avisaremos en cuanto haya un viaje cerca. Mantén la app abierta y la ubicación activa.
            </p>
          </div>
        ) : null}

        {!isOnline ? (
          <div className="mt-5 rounded-2xl border border-white/[0.06] bg-card/60 px-4 py-3.5">
            <div className="flex items-center gap-2">
              <CarFront className="h-4 w-4 text-brand" />
              <p className="text-[12px] font-semibold text-foreground">Consejo para tu día</p>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
              Las horas pico suelen ser de 7 a 9 de la mañana y de 5 a 8 de la noche. Conéctate en esos horarios para
              recibir más solicitudes.
            </p>
          </div>
        ) : null}

        {!location && locationStatus !== 'locating' ? (
          <div className="mt-3 rounded-2xl border border-warning/25 bg-warning/[0.06] px-4 py-3">
            <p className="text-[11.5px] font-medium text-warning">Activa tu ubicación para aparecer cerca de los pasajeros</p>
            <button type="button" onClick={() => void refreshLocation()} className="mt-1.5 text-[11px] font-semibold text-brand">
              Reintentar
            </button>
          </div>
        ) : null}
      </div>

      <NotificationsSheet open={notificationsOpen} onClose={() => setNotificationsOpen(false)} />
    </div>
  )
}
