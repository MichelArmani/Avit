'use client'

import { motion } from 'framer-motion'
import { ArrowLeft, ChevronRight, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

export function ScreenHeader({
  title,
  subtitle,
  onBack,
  right,
  className,
}: {
  title?: string
  subtitle?: string
  onBack?: () => void
  right?: ReactNode
  className?: string
}) {
  return (
    <header className={cn('safe-top flex items-start justify-between gap-3 px-5 pb-3', className)}>
      <div className="flex min-w-0 items-center gap-3">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            aria-label="Volver"
            className="pressable flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/[0.07] bg-card text-foreground transition-colors hover:bg-secondary"
          >
            <ArrowLeft className="h-[18px] w-[18px]" />
          </button>
        ) : null}
        <div className="min-w-0">
          {title ? (
            <h1 className="truncate text-[22px] font-semibold leading-tight tracking-[-0.03em] text-foreground">{title}</h1>
          ) : null}
          {subtitle ? <p className="mt-0.5 truncate text-[13px] text-muted-foreground">{subtitle}</p> : null}
        </div>
      </div>
      {right ? <div className="flex shrink-0 items-center gap-2">{right}</div> : null}
    </header>
  )
}

export function SectionLabel({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-end justify-between px-1 pb-2.5 pt-1">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/80">{children}</p>
      {action}
    </div>
  )
}

export function Pill({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode
  tone?: 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info'
  className?: string
}) {
  const tones: Record<string, string> = {
    neutral: 'bg-white/[0.06] text-muted-foreground border-white/[0.06]',
    brand: 'bg-brand/12 text-brand border-brand/25',
    success: 'bg-success/12 text-success border-success/25',
    warning: 'bg-warning/12 text-warning border-warning/25',
    danger: 'bg-destructive/12 text-destructive border-destructive/25',
    info: 'bg-info/12 text-info border-info/25',
  }
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-[0.01em]',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

export function StatTile({
  label,
  value,
  hint,
  icon: Icon,
  delay = 0,
}: {
  label: string
  value: ReactNode
  hint?: string
  icon?: LucideIcon
  delay?: number
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay, ease: [0.22, 1, 0.36, 1] }}
      className="rounded-2xl border border-white/[0.06] bg-card/70 px-3.5 py-3.5"
    >
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground/80">{label}</p>
        {Icon ? <Icon className="h-3.5 w-3.5 text-brand/80" /> : null}
      </div>
      <p className="tabular mt-2 text-[19px] font-semibold leading-none text-foreground">{value}</p>
      {hint ? <p className="mt-1.5 text-[11px] text-muted-foreground/80">{hint}</p> : null}
    </motion.div>
  )
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="relative mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-white/[0.06] bg-card">
        <div className="absolute inset-0 rounded-2xl bg-brand/[0.06]" />
        <Icon className="relative h-7 w-7 text-brand/80" />
      </div>
      <p className="text-[15px] font-semibold text-foreground">{title}</p>
      {description ? <p className="mt-1.5 max-w-[260px] text-[13px] leading-relaxed text-muted-foreground">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  )
}

export function ListRow({
  icon: Icon,
  title,
  subtitle,
  value,
  onClick,
  disabled,
  tone = 'default',
  className,
}: {
  icon?: LucideIcon
  title: string
  subtitle?: string
  value?: ReactNode
  onClick?: () => void
  disabled?: boolean
  tone?: 'default' | 'danger'
  className?: string
}) {
  const content = (
    <>
      {Icon ? (
        <span
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
            tone === 'danger' ? 'bg-destructive/10 text-destructive' : 'bg-white/[0.05] text-muted-foreground',
          )}
        >
          <Icon className="h-4 w-4" />
        </span>
      ) : null}
      <span className="min-w-0 flex-1 text-left">
        <span className={cn('block truncate text-[14px] font-medium', tone === 'danger' ? 'text-destructive' : 'text-foreground')}>
          {title}
        </span>
        {subtitle ? <span className="mt-0.5 block truncate text-[12px] text-muted-foreground">{subtitle}</span> : null}
      </span>
      {value ? <span className="max-w-[45%] truncate text-right text-[12px] text-muted-foreground">{value}</span> : null}
      {onClick && !disabled ? <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60" /> : null}
    </>
  )

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className={cn(
          'flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-white/[0.03] disabled:opacity-50',
          className,
        )}
      >
        {content}
      </button>
    )
  }

  return <div className={cn('flex w-full items-center gap-3 px-4 py-3.5', className)}>{content}</div>
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-10" role="status" aria-live="polite">
      <span className="h-6 w-6 animate-spin rounded-full border-2 border-brand/25 border-t-brand" />
      {label ? <p className="text-[13px] text-muted-foreground">{label}</p> : null}
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton rounded-xl', className)} aria-hidden />
}

export function Divider({ className }: { className?: string }) {
  return <div className={cn('h-px w-full bg-white/[0.06]', className)} />
}
