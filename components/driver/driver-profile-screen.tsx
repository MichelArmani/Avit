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