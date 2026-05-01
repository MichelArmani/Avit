'use client'

import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'

import { BrandMark, Wordmark } from '@/components/ui-kit/brand'
import { cn } from '@/lib/utils'

export function AuthShell({
  title,
  subtitle,
  onBack,
  children,
  footer,
  compact = false,
}: {
  title: string
  subtitle?: string
  onBack?: () => void
  children: ReactNode
  footer?: ReactNode
  compact?: boolean
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="safe-top flex items-center justify-between px-5 pb-2">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            aria-label="Volver"
            className="pressable flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.07] bg-card text-foreground transition-colors hover:bg-secondary"
          >
            <ArrowLeft className="h-[18px] w-[18px]" />
          </button>
        ) : (
          <BrandMark size={34} />
        )}
        <Wordmark className="text-lg" />
      </header>
      <div className={cn('flex flex-1 flex-col px-5', compact ? 'pt-4' : 'pt-7')}>
        <div className="mb-7">
          <h1 className="text-[30px] font-semibold leading-[1.1] tracking-[-0.035em] text-foreground">{title}</h1>
          {subtitle ? <p className="mt-2.5 max-w-[330px] text-[14px] leading-relaxed text-muted-foreground">{subtitle}</p> : null}
        </div>
        <div className="flex flex-1 flex-col">{children}</div>
      </div>
      {footer ? <div className="safe-bottom px-5 pb-4 pt-5">{footer}</div> : null}
    </div>
  )
}

export function FormError({ message }: { message: string | null | undefined }) {
  if (!message) return null
  return (
    <div
      role="alert"
      className="rounded-2xl border border-destructive/25 bg-destructive/[0.08] px-4 py-3 text-[13px] leading-relaxed text-destructive"
    >
      {message}
    </div>
  )
}

export function FormNotice({ message, tone = 'info' }: { message: string | null | undefined; tone?: 'info' | 'warning' | 'success' }) {
  if (!message) return null
  const styles: Record<string, string> = {
    info: 'border-info/25 bg-info/[0.08] text-info',
    warning: 'border-warning/25 bg-warning/[0.08] text-warning',
    success: 'border-success/25 bg-success/[0.08] text-success',
  }
  return <div className={cn('rounded-2xl border px-4 py-3 text-[12.5px] leading-relaxed', styles[tone])}>{message}</div>
}
