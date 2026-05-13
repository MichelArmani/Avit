'use client'

import { motion } from 'framer-motion'
import { CalendarDays, CheckCircle2, Clock3, MapPin, RefreshCw, XCircle } from 'lucide-react'
import { useEffect, useState } from 'react'

import { ActionButton } from '@/components/ui-kit/button'
import { EmptyState, Pill, Skeleton, StatTile } from '@/components/ui-kit/display'
import { driverApi } from '@/lib/api'
import { formatDate, formatTime, money } from '@/lib/format'
import type { DriverStats, TripHistoryItem } from '@/lib/types'
import { cn } from '@/lib/utils'

type Filter = 'all' | 'completed' | 'cancelled'

export function DriverHistoryScreen() {
  const [filter, setFilter] = useState<Filter>('all')
  const [trips, setTrips] = useState<TripHistoryItem[]>([])
  const [stats, setStats] = useState<DriverStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    void Promise.all([
      driverApi.getHistory(0, 40, filter === 'all' ? undefined : filter),
      driverApi.getStats(),
    ]).then(([history, statsResult]) => {
      if (cancelled) return
      if (history.ok) setTrips(history.data?.trips ?? [])
      else setError(history.error)
      if (statsResult.ok) setStats(statsResult.data)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [filter, refreshKey])

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto no-scrollbar">
      <div className="safe-top px-5 pb-2 pt-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground/70">Tus viajes</p>
            <h1 className="mt-1 text-[26px] font-semibold tracking-[-0.03em] text-foreground">Historial</h1>
          </div>
          <button
            type="button"
            onClick={() => setRefreshKey((key) => key + 1)}
            aria-label="Actualizar historial"
            className="pressable flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.07] bg-card text-muted-foreground"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="px-5 pb-4">
        <div className="grid grid-cols-3 gap-2">
          <StatTile label="Viajes" value={stats?.total_trips ?? 0} />
          <StatTile label="Aceptación" value={`${Math.round(stats?.acceptance_rate ?? 100)}%`} />
          <StatTile label="Cancelación" value={`${Math.round(stats?.cancellation_rate ?? 0)}%`} />
        </div>
      </div>

      <div className="flex gap-2 px-5 pb-4">
        {(['all', 'completed', 'cancelled'] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setFilter(item)}
            className={cn(
              'rounded-full border px-3.5 py-2 text-[11.5px] font-medium transition-colors',
              filter === item
                ? 'border-brand/40 bg-brand/[0.1] text-brand'
                : 'border-white/[0.07] bg-white/[0.02] text-muted-foreground',
            )}
          >
            {item === 'all' ? 'Todos' : item === 'completed' ? 'Completados' : 'Cancelados'}
          </button>
        ))}
      </div>

      <div className="flex-1 px-5 pb-8">
        {loading ? (
          <div className="space-y-2.5">
            {[0, 1, 2, 3].map((index) => (
              <Skeleton key={index} className="h-[116px] rounded-2xl" />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-destructive/25 bg-destructive/[0.08] px-4 py-5 text-center">
            <p className="text-[13px] font-medium text-destructive">No pudimos cargar el historial</p>
            <p className="mt-1 text-[11.5px] text-muted-foreground">{error}</p>
            <ActionButton size="sm" variant="outline" className="mt-3" onClick={() => setRefreshKey((key) => key + 1)}>
              Reintentar
            </ActionButton>
          </div>
        ) : trips.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title={filter === 'all' ? 'Sin viajes todavía' : 'Sin viajes en este filtro'}
            description={filter === 'all' ? 'Cuando completes viajes verás aquí tu historial y tus ganancias.' : 'Prueba con otro filtro.'}
          />
        ) : (
          <div className="space-y-2.5">
            {trips.map((trip, index) => {
              const completed = trip.status === 'completed'
              const cancelled = trip.status === 'cancelled'
              return (
                <motion.div
                  key={trip.trip_id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(index * 0.03, 0.2) }}
                  className="rounded-2xl border border-white/[0.06] bg-card px-4 py-3.5"
                >
                  <div className="mb-2.5 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                      <CalendarDays className="h-3 w-3" />
                      {formatDate(trip.created_at)}
                      <span className="text-white/15">·</span>
                      {formatTime(trip.created_at)}
                    </div>
                    <Pill tone={completed ? 'success' : cancelled ? 'danger' : 'warning'}>
                      {completed ? <CheckCircle2 className="h-3 w-3" /> : cancelled ? <XCircle className="h-3 w-3" /> : <Clock3 className="h-3 w-3" />}
                      {completed ? 'Completado' : cancelled ? 'Cancelado' : 'En curso'}
                    </Pill>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center gap-2.5">
                      <span className="h-2 w-2 rounded-full bg-brand" />
                      <p className="truncate text-[12.5px] text-foreground">{trip.origin_address}</p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-brand" />
                      <p className="truncate text-[12.5px] font-medium text-foreground">{trip.destination_address}</p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-white/[0.05] pt-2.5">
                    <p className="truncate text-[11px] text-muted-foreground">{trip.passenger?.name || 'Pasajero'}</p>
                    <p className="tabular text-[14px] font-semibold text-foreground">{money(trip.total_price)}</p>
                  </div>
                </motion.div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
