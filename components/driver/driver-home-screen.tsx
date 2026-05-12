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