'use client'

import { useEffect, useState } from 'react'

import { initials } from '@/lib/format'
import { cn } from '@/lib/utils'

function hueFromName(name: string): number {
  let hash = 0
  for (let index = 0; index < name.length; index += 1) {
    hash = name.charCodeAt(index) + ((hash << 5) - hash)
  }
  return Math.abs(hash) % 360
}

export function Avatar({
  name,
  src,
  size = 48,
  className,
  ring = false,
}: {
  name: string
  src?: string | null
  size?: number
  className?: string
  ring?: boolean
}) {
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [src])

  const canRenderImage = Boolean(src && /^https?:\/\//i.test(src) && !failed)
  const hue = hueFromName(name || 'avit')

  return (
    <div
      className={cn(
        'relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/[0.08] bg-secondary text-foreground',
        ring && 'ring-2 ring-brand/30 ring-offset-2 ring-offset-background',
        className,
      )}
      style={{
        width: size,
        height: size,
        background: canRenderImage
          ? undefined
          : `linear-gradient(150deg, hsl(${hue} 34% 27%), hsl(${(hue + 28) % 360} 30% 13%))`,
      }}
    >
      {canRenderImage ? (
        <img
          src={src ?? ''}
          alt={name}
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
          draggable={false}
        />
      ) : (
        <span className="font-semibold uppercase tracking-[-0.02em]" style={{ fontSize: Math.max(12, size * 0.36) }}>
          {initials(name)}
        </span>
      )}
    </div>
  )
}
