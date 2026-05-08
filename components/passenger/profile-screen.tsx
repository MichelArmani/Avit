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
