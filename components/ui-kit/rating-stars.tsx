'use client'

import { Star } from 'lucide-react'

import { cn } from '@/lib/utils'

export function RatingStars({
  value,
  onChange,
  size = 24,
  className,
  disabled = false,
}: {
  value: number
  onChange?: (value: number) => void
  size?: number
  className?: string
  disabled?: boolean
}) {
  const interactive = typeof onChange === 'function' && !disabled

  return (
    <div className={cn('flex items-center gap-1.5', className)} role={interactive ? 'radiogroup' : undefined}>
      {[1, 2, 3, 4, 5].map((star) => {
        const active = star <= Math.round(value)
        if (!interactive) {
          return (
            <Star
              key={star}
              aria-hidden
              style={{ width: size, height: size }}
              className={cn('transition-colors', active ? 'fill-warning text-warning' : 'fill-transparent text-muted-foreground/35')}
            />
          )
        }
        return (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={Math.round(value) === star}
            aria-label={`${star} ${star === 1 ? 'estrella' : 'estrellas'}`}
            onClick={() => onChange?.(star)}
            className="pressable rounded-md p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50"
          >
            <Star
              aria-hidden
              style={{ width: size, height: size }}
              className={cn('transition-all', active ? 'fill-warning text-warning' : 'fill-transparent text-muted-foreground/35')}
            />
          </button>
        )
      })}
    </div>
  )
}

export function RatingBadge({ value }: { value: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-[12px] font-medium text-foreground">
      <Star className="h-3.5 w-3.5 fill-warning text-warning" aria-hidden />
      {value.toFixed(1)}
    </span>
  )
}
