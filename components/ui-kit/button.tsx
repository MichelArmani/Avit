'use client'

import { Loader2 } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'

import { cn } from '@/lib/utils'

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'soft'
type ButtonSize = 'sm' | 'md' | 'lg' | 'icon'

interface ActionButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
  icon?: ReactNode
  iconRight?: ReactNode
  fullWidth?: boolean
}

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-brand text-brand-foreground shadow-[0_14px_34px_-18px_rgba(200,247,108,0.75)] hover:bg-[#d3ff7d] active:bg-[#b7e85c]',
  secondary: 'bg-secondary text-secondary-foreground hover:bg-[#1b2620] border border-white/[0.04]',
  outline: 'border border-border bg-transparent text-foreground hover:bg-white/[0.04]',
  ghost: 'bg-transparent text-foreground hover:bg-white/[0.05]',
  danger: 'border border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/15',
  soft: 'bg-brand/10 text-brand border border-brand/20 hover:bg-brand/15',
}

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-10 rounded-xl px-4 text-[13px]',
  md: 'h-12 rounded-2xl px-5 text-sm',
  lg: 'h-14 rounded-2xl px-6 text-[15px]',
  icon: 'h-11 w-11 rounded-full p-0',
}

export function ActionButton({
  variant = 'primary',
  size = 'lg',
  loading = false,
  icon,
  iconRight,
  fullWidth = false,
  className,
  children,
  disabled,
  type = 'button',
  ...props
}: ActionButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        'pressable inline-flex select-none items-center justify-center gap-2 font-semibold tracking-[-0.01em] transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        'disabled:cursor-not-allowed',
        VARIANTS[variant],
        SIZES[size],
        fullWidth && 'w-full',
        loading ? 'opacity-70' : disabled
          ? 'disabled:border-white/[0.06] disabled:bg-white/[0.05] disabled:text-muted-foreground disabled:shadow-none'
          : '',
        className,
      )}
      {...props}
    >
      {loading ? <Loader2 className="h-[18px] w-[18px] animate-spin" aria-hidden /> : icon}
      {children}
      {!loading && iconRight}
    </button>
  )
}

export function IconButton({
  label,
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      className={cn(
        'pressable inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/[0.06] bg-card/90 text-foreground backdrop-blur transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}
