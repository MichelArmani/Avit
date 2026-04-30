import { useEffect } from 'react'

import { registerBackHandler } from '@/lib/back'

export function useBackHandler(handler: () => boolean, enabled = true): void {
  useEffect(() => {
    if (!enabled) return
    return registerBackHandler(handler)
  }, [handler, enabled])
}
