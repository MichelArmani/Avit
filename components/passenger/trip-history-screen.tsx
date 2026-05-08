'use client'

import { motion } from 'framer-motion'
import { CheckCircle2, Clock3, MapPin, RefreshCw, Star, XCircle } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { ActionButton } from '@/components/ui-kit/button'
import { EmptyState, Pill, Skeleton, StatTile } from '@/components/ui-kit/display'
import { tripsApi, passengerApi } from '@/lib/api'
import { formatDate, formatTime, money, shortAddress } from '@/lib/format'
import type { PassengerStats, TripHistoryItem } from '@/lib/types'
import { cn } from '@/lib/utils'

type Filter = 'all' | 'completed' | 'cancelled'

const PAGE_SIZE = 30

export function TripHistoryScreen({ onBook }: { onBook?: () => void }) {
  const [filter, setFilter] = useState<Filter>('all')
  const [trips, setTrips] = useState<TripHistoryItem[]>([])
  const [stats, setStats] = useState<PassengerStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    void passengerApi.getStats().then((result) => {
      if (!cancelled && result.ok) setStats(result.data)
    })
    return () => {
      cancelled = true
    }
  }, [refreshKey])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    void tripsApi.getHistory(0, PAGE_SIZE, filter === 'all' ? undefined : filter).then((result) => {
      if (cancelled) return
      if (!result.ok) {
        setError(result.error)
        setTrips([])
      } else {
        setTrips(result.data?.trips ?? [])
      }
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [filter, refreshKey])

  const loadMore = useCallback(async () => {
    if (loadingMore) return
    setLoadingMore(true)
    const result = await tripsApi.getHistory(trips.length, PAGE_SIZE, filter === 'all' ? undefined : filter)
    setLoadingMore(false)
    if (result.ok && result.data?.trips?.length) {
      setTrips((current) => [...current, ...result.data.trips])
    }
  }, [filter, loadingMore, trips.length])

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto no-scrollbar">
      <div className="safe-top px-5 pb-2 pt-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground/70">Tu cuenta</p>
            <h1 className="mt-1 text-[26px] font-semibold tracking-[-0.03em] text-foreground">Actividad</h1>
          </div>
          <button
            type="button"
            onClick={() => setRefreshKey((key) => key + 1)}
            aria-label="Actualizar"
            className="pressable flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.07] bg-card text-muted-foreground"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="px-5 pb-3">
        <div className="grid grid-cols-3 gap-2">
          <StatTile label="Viajes" value={stats?.total_trips ?? 0} delay={0.02} />
          <StatTile label="Gastado" value={money(stats?.total_spent ?? 0)} delay={0.05} />
          <StatTile
            label="Rating"
            value={
              <span className="flex items-center gap-1">
                <Star className="h-4 w-4 fill-warning text-warning" />
                {Number(stats?.avg_rating ?? 5).toFixed(1)}
              </span>
            }
            delay={0.08}
          />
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
