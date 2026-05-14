'use client'

import { Bell, BellOff, Car, CheckCheck, Star, Wallet } from 'lucide-react'
import { useEffect, useState } from 'react'

import { EmptyState, Skeleton } from '@/components/ui-kit/display'
import { Sheet } from '@/components/ui-kit/sheet'
import { notificationsApi } from '@/lib/api'
import { relativeTime } from '@/lib/format'
import { useAppStore } from '@/lib/store'
import type { NotificationItem } from '@/lib/types'

function iconFor(type: string | null) {
  if (type?.includes('trip')) return Car
  if (type?.includes('payment') || type?.includes('wallet')) return Wallet
  if (type?.includes('rating')) return Star
  return Bell
}

export function NotificationsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [items, setItems] = useState<NotificationItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const setUnread = useAppStore((state) => state.setUnreadNotifications)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    setLoading(true)
    setError(null)
    const load = async () => {
      const result = await notificationsApi.getAll(0, 30)
      if (cancelled) return
      if (!result.ok) {
        setError(result.error)
        setLoading(false)
        return
      }
      setItems(result.data?.notifications ?? [])
      setUnread(result.data?.unread ?? 0)
      setLoading(false)
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [open, setUnread])

  const markAll = async () => {
    const result = await notificationsApi.markRead()
    if (!result.ok) return
    setItems((current) => current.map((item) => ({ ...item, is_read: true })))
    setUnread(0)
  }

  const unreadCount = items.filter((item) => !item.is_read).length

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Notificaciones"
      description={unreadCount > 0 ? `${unreadCount} sin leer` : 'Todo al día'}
      showClose
      footer={
        items.length > 0 ? (
          <button
            type="button"
            onClick={() => void markAll()}
            className="mx-auto flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Marcar todas como leídas
          </button>
        ) : null
      }
    >
      <div className="space-y-2 pb-2">
        {loading ? (
          <div className="space-y-2">
            {[0, 1, 2, 3].map((index) => (
              <Skeleton key={index} className="h-16 rounded-2xl" />
            ))}
          </div>
        ) : error ? (
          <p className="rounded-2xl border border-destructive/25 bg-destructive/[0.08] px-4 py-3 text-[12.5px] text-destructive">
            {error}
          </p>
        ) : items.length === 0 ? (
          <EmptyState
            icon={BellOff}
            title="No tienes notificaciones"
            description="Aquí verás las novedades de tus viajes y pagos."
          />
        ) : (
          items.map((item) => {
            const Icon = iconFor(item.notification_type)
            const unread = !item.is_read
            return (
              <div
                key={item.id}
                className={`flex items-start gap-3 rounded-2xl border px-4 py-3 ${
                  unread ? 'border-brand/20 bg-brand/[0.05]' : 'border-white/[0.06] bg-white/[0.02]'
                }`}
              >
                <span
                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    unread ? 'bg-brand/15 text-brand' : 'bg-white/[0.05] text-muted-foreground'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[13px] font-semibold text-foreground">{item.title}</p>
                    {unread ? <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" /> : null}
                  </div>
                  <p className="mt-0.5 text-[12px] leading-relaxed text-muted-foreground">{item.message}</p>
                  <p className="mt-1 text-[10.5px] text-muted-foreground/70">{relativeTime(item.created_at)}</p>
                </div>
              </div>
            )
          })
        )}
      </div>
    </Sheet>
  )
}
