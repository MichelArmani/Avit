'use client'

import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'

import { useBackHandler } from '@/hooks/use-back-handler'
import { cn } from '@/lib/utils'

interface SheetProps {
  open: boolean
  onClose: () => void
  title?: string
  description?: string
  children?: ReactNode
  footer?: ReactNode
  dismissible?: boolean
  showClose?: boolean
  className?: string
  bodyClassName?: string
  initialFocus?: boolean
}

let bodyLocks = 0
let previousOverflow = ''

export function Sheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  dismissible = true,
  showClose = true,
  className,
  bodyClassName,
  initialFocus = false,
}: SheetProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  const titleId = useId()
  closeRef.current = onClose

  useBackHandler(() => {
    if (!open) return false
    if (dismissible) closeRef.current()
    return true
  }, open)

  useEffect(() => {
    if (!open) return
    if (bodyLocks === 0) {
      previousOverflow = document.body.style.overflow
      document.body.style.overflow = 'hidden'
    }
    bodyLocks += 1

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && dismissible) closeRef.current()
    }
    document.addEventListener('keydown', onKeyDown)

    let focusTimer: ReturnType<typeof setTimeout> | null = null
    if (initialFocus) {
      focusTimer = setTimeout(() => {
        const target =
          panelRef.current?.querySelector<HTMLElement>('input:not([type="hidden"]), textarea, select') ??
          panelRef.current?.querySelector<HTMLElement>('button')
        target?.focus()
      }, 140)
    }

    return () => {
      if (focusTimer) clearTimeout(focusTimer)
      document.removeEventListener('keydown', onKeyDown)
      bodyLocks = Math.max(0, bodyLocks - 1)
      if (bodyLocks === 0) document.body.style.overflow = previousOverflow
    }
  }, [open, dismissible, initialFocus])

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="sheet-root"
          className="fixed inset-0 z-50 flex items-end justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <button
            type="button"
            aria-label="Cerrar"
            tabIndex={-1}
            className="absolute inset-0 bg-black/70 backdrop-blur-[3px]"
            onClick={() => {
              if (dismissible) closeRef.current()
            }}
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? titleId : undefined}
            initial={{ y: '100%', opacity: 0.6 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.4 }}
            transition={{ type: 'spring', damping: 34, stiffness: 360, mass: 0.9 }}
            className={cn(
              'relative flex w-full max-w-[560px] flex-col overflow-hidden rounded-t-[28px] border-t border-white/[0.08] bg-popover shadow-[0_-30px_80px_-30px_rgba(0,0,0,0.9)]',
              'max-h-[92dvh] safe-bottom',
              className,
            )}
          >
            <div className="flex justify-center pt-2.5 pb-1">
              <div className="h-1 w-10 rounded-full bg-white/15" />
            </div>
            {title || showClose ? (
              <div className="flex items-start justify-between gap-4 px-6 pt-2 pb-4">
                <div className="min-w-0">
                  {title ? (
                    <h2 id={titleId} className="text-[20px] font-semibold tracking-[-0.02em] text-foreground">
                      {title}
                    </h2>
                  ) : null}
                  {description ? <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</p> : null}
                </div>
                {showClose && dismissible ? (
                  <button
                    type="button"
                    onClick={() => closeRef.current()}
                    aria-label="Cerrar"
                    className="pressable -mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-muted-foreground transition-colors hover:text-foreground"
                  >
                    <X className="h-4 w-4" />
                  </button>
                ) : null}
              </div>
            ) : null}
            <div className={cn('min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-4', bodyClassName)}>{children}</div>
            {footer ? <div className="border-t border-white/[0.06] px-6 pb-2 pt-4">{footer}</div> : null}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
