'use client'

import { AnimatePresence, motion } from 'framer-motion'

import { BrandMark, Wordmark } from '@/components/ui-kit/brand'

export function AppSplash({ visible, label = 'Preparando tu viaje' }: { visible: boolean; label?: string }) {
  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          key="splash"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-background"
          role="status"
          aria-live="polite"
        >
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute left-1/2 top-1/2 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand/[0.07] blur-3xl" />
          </div>
          <motion.div
            initial={{ scale: 0.86, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', damping: 18, stiffness: 220 }}
            className="relative"
          >
            <div className="absolute inset-0 animate-ping rounded-[24px] bg-brand/10" />
            <BrandMark size={78} className="relative rounded-[24px]" />
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="mt-5 flex flex-col items-center"
          >
            <Wordmark className="text-[28px]" />
            <p className="mt-2 text-[13px] text-muted-foreground">{label}</p>
          </motion.div>
          <div className="mt-9 h-1 w-28 overflow-hidden rounded-full bg-white/[0.07]">
            <motion.div
              className="h-full w-1/2 rounded-full bg-brand"
              animate={{ x: ['-110%', '220%'] }}
              transition={{ repeat: Infinity, duration: 1.5, ease: 'easeInOut' }}
            />
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
