'use client'

import { motion } from 'framer-motion'
import {
  Bell,
  CarFront,
  ChevronRight,
  HelpCircle,
  Info,
  LogOut,
  Mail,
  MapPin,
  Pencil,
  ShieldCheck,
  Star,
  UserRound,
} from 'lucide-react'
import { useEffect, useState } from 'react'

import { EditEmailSheet } from '@/components/modals/edit-email-sheet'
import { EditProfileSheet } from '@/components/modals/edit-profile-sheet'
import { FavoritesSheet } from '@/components/modals/favorites-sheet'
import { HelpCenterSheet } from '@/components/modals/help-center-sheet'
import { LegalSheet, type LegalKind } from '@/components/modals/legal-sheet'
import { NotificationsSheet } from '@/components/modals/notifications-sheet'
import { Avatar } from '@/components/ui-kit/avatar'
import { ActionButton } from '@/components/ui-kit/button'
import { ListRow, Pill, SectionLabel, Skeleton } from '@/components/ui-kit/display'
import { passengerApi } from '@/lib/api'
import { APP_VERSION } from '@/lib/config'
import { formatDate, money } from '@/lib/format'
import { useAppStore } from '@/lib/store'
import type { PassengerStats } from '@/lib/types'

export function ProfileScreen({ onSwitchToDriver }: { onSwitchToDriver: () => void }) {
  const user = useAppStore((state) => state.user)
  const favorites = useAppStore((state) => state.favorites)
  const unread = useAppStore((state) => state.unreadNotifications)
  const clearSession = useAppStore((state) => state.clearSession)
  const [stats, setStats] = useState<PassengerStats | null>(null)
  const [loadingStats, setLoadingStats] = useState(true)
  const [profileOpen, setProfileOpen] = useState(false)
  const [emailOpen, setEmailOpen] = useState(false)
  const [favoritesOpen, setFavoritesOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [legal, setLegal] = useState<LegalKind | null>(null)

  useEffect(() => {
    let cancelled = false
    void passengerApi.getStats().then((result) => {
      if (cancelled) return
      if (result.ok) setStats(result.data)
      setLoadingStats(false)
    })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto no-scrollbar">
      <div className="safe-top px-5 pb-2 pt-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground/70">Tu cuenta</p>
            <h1 className="mt-1 text-[26px] font-semibold tracking-[-0.03em] text-foreground">Perfil</h1>
          </div>
          <button
            type="button"
            onClick={() => setNotificationsOpen(true)}
            aria-label="Notificaciones"
            className="pressable relative flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.07] bg-card text-foreground"
          >
            <Bell className="h-[18px] w-[18px]" />
            {unread > 0 ? <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-brand" /> : null}
          </button>
        </div>
      </div>

      <div className="px-5 pb-4">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-4 rounded-3xl border border-white/[0.06] bg-card px-4 py-4"
        >
          <Avatar name={user?.full_name ?? 'Avit'} src={user?.profile_image} size={66} ring />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[18px] font-semibold tracking-[-0.02em] text-foreground">{user?.full_name || 'Usuario'}</h2>
            <p className="mt-0.5 text-[12px] text-muted-foreground">{user?.phone_number}</p>
            <div className="mt-2 flex items-center gap-2">
              <Pill tone="brand">
                <Star className="h-3 w-3" />
                {Number(stats?.avg_rating ?? user?.rating ?? 5).toFixed(1)}
              </Pill>
              <Pill tone="neutral">
                <UserRound className="h-3 w-3" />
                Pasajero
              </Pill>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            aria-label="Editar perfil"
            className="pressable flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/[0.05] text-muted-foreground"
          >
            <Pencil className="h-4 w-4" />
          </button>
        </motion.div>
      </div>

      <div className="px-5 pb-4">
        {loadingStats ? (
          <Skeleton className="h-[74px] rounded-2xl" />
        ) : (
          <div className="grid grid-cols-3 divide-x divide-white/[0.05] rounded-2xl border border-white/[0.06] bg-white/[0.02] py-3">
            <div className="text-center">
              <p className="tabular text-[17px] font-semibold text-foreground">{stats?.total_trips ?? 0}</p>
              <p className="mt-0.5 text-[10px] uppercase tracking-[0.08em] text-muted-foreground/70">Viajes</p>
            </div>
            <div className="text-center">
              <p className="tabular text-[17px] font-semibold text-foreground">{money(stats?.total_spent ?? 0)}</p>
              <p className="mt-0.5 text-[10px] uppercase tracking-[0.08em] text-muted-foreground/70">Gastado</p>
            </div>
            <div className="text-center">
              <p className="text-[13px] font-semibold text-foreground">
                {stats?.member_since ? formatDate(stats.member_since) : formatDate(user?.created_at) === 'Sin fecha' ? '2026' : formatDate(user?.created_at)}
              </p>
              <p className="mt-1 text-[10px] uppercase tracking-[0.08em] text-muted-foreground/70">Miembro</p>
            </div>
          </div>
        )}
      </div>

      <div className="px-5 pb-4">
        <button
          type="button"
          onClick={onSwitchToDriver}
          className="pressable flex w-full items-center gap-3.5 rounded-2xl border border-brand/20 bg-brand/[0.05] px-4 py-4 text-left"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand text-brand-foreground">
            <CarFront className="h-5 w-5" />
          </span>
          <span className="flex-1">
            <span className="block text-[13.5px] font-semibold text-foreground">Conduce y gana con Avit</span>
            <span className="mt-0.5 block text-[11px] text-muted-foreground">Recibe viajes y cobra directo.</span>
          </span>
          <ChevronRight className="h-4 w-4 text-brand" />
        </button>
      </div>

      <div className="space-y-4 px-5 pb-8">
        <div>
          <SectionLabel>Cuenta</SectionLabel>
          <div className="divide-y divide-white/[0.05] overflow-hidden rounded-2xl border border-white/[0.06] bg-card">
            <ListRow icon={UserRound} title="Información personal" subtitle={user?.full_name} onClick={() => setProfileOpen(true)} />
            <ListRow icon={Mail} title="Correo electrónico" subtitle={user?.email || 'Agregar correo'} onClick={() => setEmailOpen(true)} />
            <ListRow icon={ShieldCheck} title="Teléfono verificado" subtitle={user?.phone_number} />
          </div>
        </div>

        <div>
          <SectionLabel>Preferencias</SectionLabel>
          <div className="divide-y divide-white/[0.05] overflow-hidden rounded-2xl border border-white/[0.06] bg-card">
            <ListRow
              icon={MapPin}
              title="Lugares guardados"
              subtitle={favorites.length === 0 ? 'Agrega tus direcciones frecuentes' : `${favorites.length} ${favorites.length === 1 ? 'lugar' : 'lugares'}`}
              onClick={() => setFavoritesOpen(true)}
            />
            <ListRow
              icon={Bell}
              title="Notificaciones"
              subtitle={unread > 0 ? `${unread} sin leer` : 'Al día'}
              onClick={() => setNotificationsOpen(true)}
            />
            <ListRow icon={HelpCircle} title="Centro de ayuda" onClick={() => setHelpOpen(true)} />
          </div>
        </div>

        <div>
          <SectionLabel>Legal</SectionLabel>
          <div className="divide-y divide-white/[0.05] overflow-hidden rounded-2xl border border-white/[0.06] bg-card">
            <ListRow icon={Info} title="Términos del servicio" onClick={() => setLegal('terms')} />
            <ListRow icon={ShieldCheck} title="Política de privacidad" onClick={() => setLegal('privacy')} />
          </div>
        </div>

        <ActionButton variant="danger" fullWidth icon={<LogOut className="h-4 w-4" />} onClick={() => clearSession()}>
          Cerrar sesión
        </ActionButton>

        <p className="text-center text-[10.5px] text-muted-foreground/60">Avit {APP_VERSION} · Hecho en Venezuela</p>
      </div>

      <EditProfileSheet open={profileOpen} onClose={() => setProfileOpen(false)} />
      <EditEmailSheet open={emailOpen} onClose={() => setEmailOpen(false)} />
      <FavoritesSheet open={favoritesOpen} onClose={() => setFavoritesOpen(false)} />
      <NotificationsSheet open={notificationsOpen} onClose={() => setNotificationsOpen(false)} />
      <HelpCenterSheet
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        onOpenLegal={(kind) => setLegal(kind)}
      />
      <LegalSheet open={legal !== null} kind={legal ?? 'terms'} onClose={() => setLegal(null)} />
    </div>
  )
}
