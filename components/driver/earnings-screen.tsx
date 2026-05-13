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

      <div className="space-y-4 px-5 pb-8">
        {loading ? (
          <>
            <Skeleton className="h-[140px] rounded-3xl" />
            <div className="grid grid-cols-2 gap-2">
              <Skeleton className="h-[74px] rounded-2xl" />
              <Skeleton className="h-[74px] rounded-2xl" />
            </div>
            <Skeleton className="h-[180px] rounded-2xl" />
          </>
        ) : error ? (
          <div className="rounded-2xl border border-destructive/25 bg-destructive/[0.08] px-4 py-5 text-center">
            <p className="text-[13px] font-medium text-destructive">No pudimos cargar tus ganancias</p>
            <p className="mt-1 text-[11.5px] text-muted-foreground">{error}</p>
            <ActionButton size="sm" variant="outline" className="mt-3" onClick={reload}>
              Reintentar
            </ActionButton>
          </div>
        ) : !hasData ? (
          <EmptyState
            icon={BarChart3}
            title="Aún no hay ganancias"
            description="Completa viajes para ver aquí tus ingresos y tu desglose diario."
          />
        ) : (
          <>
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="relative overflow-hidden rounded-3xl border border-brand/25 bg-brand/[0.07] px-5 py-5"
            >
              <div className="pointer-events-none absolute -right-10 -top-14 h-40 w-40 rounded-full bg-brand/10 blur-2xl" />
              <div className="flex items-center justify-between">
                <p className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground">Ganancia neta</p>
                <Wallet className="h-4 w-4 text-brand" />
              </div>
              <p className="tabular mt-2 text-[38px] font-semibold leading-none tracking-[-0.03em] text-foreground">{money(net)}</p>
              <div className="mt-3 flex items-center gap-2 text-[11px] text-muted-foreground">
                <TrendingUp className="h-3.5 w-3.5 text-brand" />
                <span>{data?.total_trips ?? 0} viajes completados</span>
                <span className="h-1 w-1 rounded-full bg-white/20" />
                <span>{money(data?.avg_per_trip ?? 0)} promedio</span>
              </div>
            </motion.div>

            <div className="grid grid-cols-2 gap-2">
              <StatTile label="Bruto" value={money(gross)} icon={CalendarDays} />
              <StatTile label="Comisión" value={`-${money(fee)}`} icon={BarChart3} />
            </div>

            {breakdown.length > 0 ? (
              <div className="rounded-2xl border border-white/[0.06] bg-card px-4 py-4">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">Por día</h3>
                  <span className="text-[10.5px] text-muted-foreground/70">{PERIODS.find((item) => item.id === period)?.label}</span>
                </div>
                <div className="flex h-40 items-end gap-2">
                  {breakdown.map((day) => {
                    const value = Number(day.earnings) || 0
                    const barHeight = Math.max(4, Math.round((value / max) * 104))
                    return (
                      <div key={`${day.day}-${day.date ?? ''}`} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: barHeight }}
                          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                          className={cn('w-full max-w-[26px] rounded-t-md', value > 0 ? 'bg-brand/80' : 'bg-white/[0.06]')}
                        />
                        <span className="text-[9.5px] text-muted-foreground">{day.day?.slice(0, 3)}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
            ) : null}

            <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-4">
              <h3 className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">Resumen</h3>
              <div className="mt-3 space-y-2.5 text-[12.5px]">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Viajes cobrados</span>
                  <span className="tabular font-medium text-foreground">{money(gross)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Comisión Avit</span>
                  <span className="tabular font-medium text-destructive">-{money(fee)}</span>
                </div>
                <div className="flex justify-between border-t border-white/[0.06] pt-2.5">
                  <span className="font-semibold text-foreground">Total neto</span>
                  <span className="tabular font-semibold text-brand">{money(net)}</span>
                </div>
              </div>
              <p className="mt-3 text-[10.5px] leading-relaxed text-muted-foreground/70">
                El cobro se realiza directo al pasajero. La comisión se descuenta de tus ganancias en Avit.
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
