'use client'

import { AnimatePresence, motion } from 'framer-motion'
import { WifiOff } from 'lucide-react'

export function OfflineBanner({ offline }: { offline: boolean }) {
  return (
    <AnimatePresence>
      {offline ? (
        <motion.div
          initial={{ y: -40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -40, opacity: 0 }}
          className="pointer-events-none fixed left-0 right-0 top-0 z-[90] flex justify-center px-4"
          style={{ paddingTop: 'max(10px, env(safe-area-inset-top))' }}
          role="status"
        >
          <div className="flex items-center gap-2 rounded-full border border-warning/25 bg-[#1A140A]/95 px-3.5 py-1.5 text-[11px] font-medium text-warning shadow-lg backdrop-blur">
            <WifiOff className="h-3.5 w-3.5" />
            Sin conexión. Reintentaremos automáticamente.
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
