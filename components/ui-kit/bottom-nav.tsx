'use client'

import type { LucideIcon } from 'lucide-react'

import { cn } from '@/lib/utils'

export interface NavItem {
  id: string
  label: string
  icon: LucideIcon
  badge?: number
}

export function BottomNav({
  items,
  active,
  onChange,
}: {
  items: NavItem[]
  active: string
  onChange: (id: string) => void
}) {
  return (
    <nav className="safe-bottom shrink-0 border-t border-white/[0.06] bg-background/95 px-2 pt-2 backdrop-blur-xl">
      <div className="flex items-stretch justify-around">
        {items.map((item) => {
          const isActive = item.id === active
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className="pressable group relative flex flex-1 flex-col items-center gap-1.5 rounded-2xl px-2 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
            >
              <span
                className={cn(
                  'relative flex h-9 w-12 items-center justify-center rounded-full transition-colors',
                  isActive ? 'bg-brand/12' : 'bg-transparent',
                )}
              >
                <item.icon
                  className={cn('h-[21px] w-[21px] transition-colors', isActive ? 'text-brand' : 'text-muted-foreground')}
                  strokeWidth={isActive ? 2.2 : 1.8}
                />
                {item.badge && item.badge > 0 ? (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[9px] font-bold text-white">
                    {item.badge > 9 ? '9+' : item.badge}
                  </span>
                ) : null}
              </span>
              <span
                className={cn(
                  'text-[10.5px] font-medium tracking-[0.01em] transition-colors',
                  isActive ? 'text-foreground' : 'text-muted-foreground',
                )}
              >
                {item.label}
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
