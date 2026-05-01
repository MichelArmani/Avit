'use client'

import { useId } from 'react'

import { cn } from '@/lib/utils'

export function BrandMark({ size = 40, className }: { size?: number; className?: string }) {
  const gradientId = useId().replace(/:/g, '')
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={cn('shrink-0', className)}
      role="img"
      aria-label="Avit"
    >
      <defs>
        <linearGradient id={gradientId} x1="10" y1="52" x2="54" y2="12" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#8FDD45" />
          <stop offset="0.55" stopColor="#C8F76C" />
          <stop offset="1" stopColor="#EFFFC9" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="19" fill="#0B100C" />
      <rect x="0.75" y="0.75" width="62.5" height="62.5" rx="18.25" fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="1.5" />
      <path
        d="M16.5 47L32 14.5L47.5 47"
        fill="none"
        stroke={`url(#${gradientId})`}
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M24.4 36.4H39.6" stroke={`url(#${gradientId})`} strokeWidth="6.5" strokeLinecap="round" />
    </svg>
  )
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('text-[22px] font-bold leading-none tracking-[-0.055em] text-foreground', className)}>
      avit<span className="text-brand">.</span>
    </span>
  )
}

export function LogoLockup({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <BrandMark size={compact ? 32 : 38} />
      <Wordmark className={compact ? 'text-xl' : 'text-2xl'} />
    </div>
  )
}
