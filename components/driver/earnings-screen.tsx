'use client'

import { motion } from 'framer-motion'
import { BarChart3, CalendarDays, RefreshCw, TrendingUp, Wallet } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { ActionButton } from '@/components/ui-kit/button'
import { EmptyState, Skeleton, StatTile } from '@/components/ui-kit/display'
import { driverApi } from '@/lib/api'
import { money } from '@/lib/format'
import type { DriverEarnings } from '@/lib/types'
import { cn } from '@/lib/utils'

type Period = 'today' | 'week' | 'month'

const PERIODS: Array<{ id: Period; label: string }> = [
  { id: 'today', label: 'Hoy' },
  { id: 'week', label: 'Semana' },
  { id: 'month', label: 'Mes' },
]

export function EarningsScreen() {
  const [period, setPeriod] = useState<Period>('week')
  const [data, setData] = useState<DriverEarnings | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    void driverApi.getEarnings(period).then((result) => {
      if (cancelled) return
      if (result.ok) {
        setData(result.data)
      } else {
        setError(result.error)
        setData(null)
      }
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [period, refreshKey])

  const reload = useCallback(() => setRefreshKey((key) => key + 1), [])

  const gross = Number(data?.gross_earnings ?? 0)
  const fee = Number(data?.platform_fee ?? 0)
  const net = Number(data?.driver_earnings ?? 0)
  const breakdown = data?.daily_breakdown ?? []
  const max = Math.max(1, ...breakdown.map((day) => Number(day.earnings) || 0))
  const hasData = Boolean(data && (data.total_trips > 0 || net > 0))

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto no-scrollbar">
      <div className="safe-top px-5 pb-2 pt-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground/70">Tus ingresos</p>
            <h1 className="mt-1 text-[26px] font-semibold tracking-[-0.03em] text-foreground">Ganancias</h1>
          </div>
          <button
            type="button"
            onClick={reload}
            aria-label="Actualizar ganancias"
            className="pressable flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.07] bg-card text-muted-foreground"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="px-5 pb-4">
        <div className="flex rounded-2xl border border-white/[0.06] bg-white/[0.02] p-1">
          {PERIODS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPeriod(item.id)}
              className={cn(
                'flex-1 rounded-xl py-2.5 text-[12px] font-semibold transition-colors',
                period === item.id ? 'bg-brand text-brand-foreground' : 'text-muted-foreground',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
