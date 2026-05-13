'use client'

import { motion } from 'framer-motion'
import {
  Award,
  Bell,
  CarFront,
  ChevronRight,
  CreditCard,
  HelpCircle,
  Info,
  LogOut,
  Pencil,
  ShieldAlert,
  ShieldCheck,
  Star,
  UserRound,
} from 'lucide-react'
import { useEffect, useState } from 'react'

import { DriverForm } from '@/components/driver/driver-form'
import { HelpCenterSheet } from '@/components/modals/help-center-sheet'
import { LegalSheet, type LegalKind } from '@/components/modals/legal-sheet'
import { NotificationsSheet } from '@/components/modals/notifications-sheet'
import { Avatar } from '@/components/ui-kit/avatar'
import { ActionButton } from '@/components/ui-kit/button'
import { ListRow, Pill, Skeleton, StatTile } from '@/components/ui-kit/display'
import { driverApi } from '@/lib/api'
import { formatDate } from '@/lib/format'
import { useAppStore } from '@/lib/store'
import type { DriverStats } from '@/lib/types'

export function DriverProfileScreen({ onEditProfile }: { onEditProfile?: () => void }) {
  const user = useAppStore((state) => state.user)
  const profile = useAppStore((state) => state.driverProfile)
  const setRole = useAppStore((state) => state.setRole)
  const clearSession = useAppStore((state) => state.clearSession)
  const [stats, setStats] = useState<DriverStats | null>(null)
  const [loadingStats, setLoadingStats] = useState(true)
  const [editing, setEditing] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [legal, setLegal] = useState<LegalKind | null>(null)

  useEffect(() => {
    let cancelled = false
    if (!profile) {
      setLoadingStats(false)
      return
    }
    void driverApi.getStats().then((result) => {
      if (cancelled) return
      if (result.ok) setStats(result.data)
      setLoadingStats(false)
    })
    return () => {
      cancelled = true
    }
  }, [profile])

  if (!profile || editing) {
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto no-scrollbar">
        <div className="safe-top px-5 pb-2 pt-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground/70">
                {profile ? 'Datos del conductor' : 'Nuevo conductor'}
              </p>
              <h1 className="mt-1 text-[26px] font-semibold tracking-[-0.03em] text-foreground">
                {profile ? 'Editar perfil' : 'Actívate para conducir'}
              </h1>
            </div>
            {profile ? (
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="text-[12px] font-medium text-muted-foreground"
              >
                Cerrar
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setRole(null)}
                className="rounded-full border border-white/[0.07] bg-card px-3 py-2 text-[11px] font-medium text-muted-foreground"
              >
                Cambiar rol
              </button>
            )}
          </div>
        </div>
        <div className="space-y-5 px-5 pb-10">
          {!profile ? (
            <div className="rounded-2xl border border-brand/20 bg-brand/[0.05] px-4 py-4">
              <p className="text-[13px] font-semibold text-foreground">Completa tu registro de conductor</p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">
                Necesitamos tu licencia, los datos del vehículo y tu Pago Móvil para habilitar los viajes.
              </p>
            </div>
          ) : null}
          <DriverForm
            mode={profile ? 'edit' : 'register'}
            profile={profile}
            onSaved={() => {
              setEditing(false)
              onEditProfile?.()
            }}
            onCancel={profile ? () => setEditing(false) : undefined}
          />
        </div>
      </div>
    )
  }

  const complete = Boolean(
    profile.vehicle_make && profile.vehicle_model && profile.vehicle_plate && profile.pagomovil_phone && profile.pagomovil_ci && profile.pagomovil_bank,
  )
  const expired = Boolean(profile.license_expiry && String(profile.license_expiry).slice(0, 10) < new Date().toISOString().slice(0, 10))

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto no-scrollbar">
      <div className="safe-top px-5 pb-2 pt-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground/70">Conductor</p>
            <h1 className="mt-1 text-[26px] font-semibold tracking-[-0.03em] text-foreground">Perfil</h1>
          </div>
          <button
            type="button"
            onClick={() => setNotificationsOpen(true)}
            aria-label="Notificaciones"
            className="pressable flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.07] bg-card text-foreground"
          >
            <Bell className="h-[18px] w-[18px]" />
          </button>
        </div>
      </div>

      <div className="px-5 pb-4">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-4 rounded-3xl border border-white/[0.06] bg-card px-4 py-4">
          <Avatar name={user?.full_name ?? 'Conductor'} src={user?.profile_image} size={66} ring />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[18px] font-semibold tracking-[-0.02em] text-foreground">{user?.full_name || 'Conductor'}</h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <Pill tone={expired ? 'danger' : 'success'}>
                <ShieldCheck className="h-3 w-3" />
                {expired ? 'Licencia vencida' : 'Verificado'}
              </Pill>
              <Pill tone="brand">
                <Star className="h-3 w-3" />
                {Number(stats?.avg_rating ?? profile.rating ?? 5).toFixed(1)}
              </Pill>
            </div>
            <p className="mt-1.5 text-[11px] text-muted-foreground">{user?.phone_number}</p>
          </div>
          <button
            type="button"
            onClick={() => setEditing(true)}
            aria-label="Editar perfil"
            className="pressable flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/[0.05] text-muted-foreground"
          >
            <Pencil className="h-4 w-4" />
          </button>
        </motion.div>
      </div>

      {!complete ? (
        <div className="px-5 pb-4">
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="flex w-full items-start gap-3 rounded-2xl border border-warning/25 bg-warning/[0.07] px-4 py-3.5 text-left"
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            <span className="flex-1">
              <span className="block text-[12.5px] font-semibold text-warning">Perfil incompleto</span>
              <span className="mt-0.5 block text-[11px] leading-relaxed text-muted-foreground">
                Completa los datos del vehículo y Pago Móvil para recibir viajes.
              </span>
            </span>
            <ChevronRight className="mt-1 h-4 w-4 text-warning" />
          </button>
        </div>
      ) : null}

      <div className="px-5 pb-4">
        {loadingStats ? (
          <Skeleton className="h-[82px] rounded-2xl" />
        ) : (
          <div className="grid grid-cols-4 gap-2">
            <StatTile label="Viajes" value={stats?.total_trips ?? profile.total_trips ?? 0} />
            <StatTile label="Rating" value={Number(stats?.avg_rating ?? profile.rating ?? 5).toFixed(1)} />
            <StatTile label="Acept." value={`${Math.round(stats?.acceptance_rate ?? profile.acceptance_rate ?? 100)}%`} />
            <StatTile label="Cancel." value={`${Math.round(stats?.cancellation_rate ?? profile.cancellation_rate ?? 0)}%`} />
          </div>
        )}
      </div>

      <div className="space-y-4 px-5 pb-8">
        <div className="rounded-2xl border border-white/[0.06] bg-card px-4 py-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CarFront className="h-4 w-4 text-brand" />
              <h3 className="text-[13px] font-semibold text-foreground">Mi vehículo</h3>
            </div>
            <button type="button" onClick={() => setEditing(true)} className="text-[11.5px] font-medium text-brand">
              Editar
            </button>
          </div>
          <div className="grid grid-cols-2 gap-y-2.5 text-[12px]">
            <div>
              <p className="text-muted-foreground">Marca</p>
              <p className="font-medium text-foreground">{profile.vehicle_make || '—'}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Modelo</p>
              <p className="font-medium text-foreground">{profile.vehicle_model || '—'}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Año</p>
              <p className="font-medium text-foreground">{profile.vehicle_year || '—'}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Color</p>
              <p className="font-medium text-foreground">{profile.vehicle_color || '—'}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Placa</p>
              <p className="font-medium uppercase text-foreground">{profile.vehicle_plate || '—'}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Licencia</p>
              <p className={`font-medium uppercase ${expired ? 'text-destructive' : 'text-foreground'}`}>{profile.license_number || '—'}</p>
            </div>
          </div>
          <p className="mt-3 border-t border-white/[0.05] pt-2.5 text-[10.5px] text-muted-foreground">
            Licencia válida hasta {formatDate(profile.license_expiry)}
          </p>
        </div>

        <div className="rounded-2xl border border-white/[0.06] bg-card px-4 py-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-brand" />
              <h3 className="text-[13px] font-semibold text-foreground">Pago Móvil</h3>
            </div>
            <button type="button" onClick={() => setEditing(true)} className="text-[11.5px] font-medium text-brand">
              Editar
            </button>
          </div>
          <div className="grid grid-cols-2 gap-y-2.5 text-[12px]">
            <div>
              <p className="text-muted-foreground">Teléfono</p>
              <p className="font-medium text-foreground">{profile.pagomovil_phone || 'No registrado'}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Cédula</p>
              <p className="font-medium uppercase text-foreground">{profile.pagomovil_ci || 'No registrado'}</p>
            </div>
            <div className="col-span-2">
              <p className="text-muted-foreground">Banco</p>
              <p className="font-medium text-foreground">{profile.pagomovil_bank || 'No registrado'}</p>
            </div>
          </div>
        </div>

        <div>
          <div className="divide-y divide-white/[0.05] overflow-hidden rounded-2xl border border-white/[0.06] bg-card">
            <ListRow icon={UserRound} title="Cambiar a pasajero" subtitle="Pide un viaje cuando no conduzcas" onClick={() => setRole('passenger')} />
            <ListRow icon={Bell} title="Notificaciones" subtitle="Avisos de viajes y pagos" onClick={() => setNotificationsOpen(true)} />
            <ListRow icon={HelpCircle} title="Centro de ayuda" onClick={() => setHelpOpen(true)} />
            <ListRow icon={Info} title="Términos y privacidad" onClick={() => setLegal('terms')} />
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
          <Award className="h-4 w-4 text-brand" />
          <p className="text-[11.5px] leading-relaxed text-muted-foreground">
            Mantén tu calificación alta para recibir más solicitudes.
          </p>
        </div>

        <ActionButton variant="danger" fullWidth icon={<LogOut className="h-4 w-4" />} onClick={() => clearSession()}>
          Cerrar sesión
        </ActionButton>

        <p className="text-center text-[10.5px] text-muted-foreground/60">Avit Conductor 3.0 · Hecho en Venezuela</p>
      </div>

      <NotificationsSheet open={notificationsOpen} onClose={() => setNotificationsOpen(false)} />
      <HelpCenterSheet open={helpOpen} onClose={() => setHelpOpen(false)} onOpenLegal={(kind) => setLegal(kind)} />
      <LegalSheet open={legal !== null} kind={legal ?? 'terms'} onClose={() => setLegal(null)} />
    </div>
  )
}
