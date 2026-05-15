'use client'

import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'

import { AuthFlow } from '@/components/auth/auth-flow'
import { RoleSelector } from '@/components/auth/role-selector'
import { DriverApp } from '@/components/driver/driver-app'
import { PassengerApp } from '@/components/passenger/passenger-app'
import { ErrorBoundary } from '@/components/ui-kit/error-boundary'
import { OfflineBanner } from '@/components/ui-kit/offline-banner'
import { AppSplash } from '@/components/ui-kit/splash'
import { AppToaster } from '@/components/ui-kit/toaster'
import { usePolling } from '@/hooks/use-polling'
import { notificationsApi } from '@/lib/api'
import { runBackHandlers } from '@/lib/back'
import { APP_VERSION } from '@/lib/config'
import {
  deviceType,
  exitApp,
  hideSplashScreen,
  initializeNativeShell,
  installIdentifier,
  setupNativeListeners,
} from '@/lib/platform'
import { useAppStore } from '@/lib/store'

function RootRouter() {
  const ready = useAppStore((state) => state.ready)
  const token = useAppStore((state) => state.token)
  const user = useAppStore((state) => state.user)
  const role = useAppStore((state) => state.role)
  const setUnreadNotifications = useAppStore((state) => state.setUnreadNotifications)
  const [checking, setChecking] = useState(true)
  const [online, setOnline] = useState(true)

  useEffect(() => {
    useAppStore.getState().hydrate()
  }, [])

  useEffect(() => {
    const update = () => setOnline(typeof navigator === 'undefined' ? true : navigator.onLine)
    update()
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])

  useEffect(() => {
    void initializeNativeShell()
    const dispose = setupNativeListeners({
      onBack: () => {
        if (runBackHandlers()) return
        void exitApp()
      },
      onActiveChange: () => undefined,
      onNetworkChange: (connected) => setOnline(connected),
    })
    return dispose
  }, [])

  useEffect(() => {
    if (!ready) return
    const state = useAppStore.getState()
    if (!state.token) {
      setChecking(false)
      return
    }
    let cancelled = false
    const fallback = setTimeout(() => {
      if (!cancelled) setChecking(false)
    }, 4000)

    const validate = async () => {
      const profile = await state.refreshProfile()
      if (cancelled) return
      if (profile?.is_driver || state.driverProfile) {
        await state.refreshDriverProfile()
      }
      if (cancelled) return
      clearTimeout(fallback)
      setChecking(false)
    }

    void validate()
    return () => {
      cancelled = true
      clearTimeout(fallback)
    }
  }, [ready])

  useEffect(() => {
    if (!ready || checking) return
    void hideSplashScreen()
  }, [ready, checking])

  useEffect(() => {
    if (!token) return
    void notificationsApi.registerToken(installIdentifier(), deviceType(), APP_VERSION)
  }, [token])

  usePolling(
    async () => {
      const result = await notificationsApi.getAll(0, 1)
      if (result.ok) setUnreadNotifications(result.data?.unread ?? 0)
    },
    60000,
    Boolean(token),
  )

  const showSplash = !ready || checking

  return (
    <>
      <OfflineBanner offline={!online} />
      <div className="app-frame">
        <AnimatePresence mode="wait" initial={false}>
          {!token || !user ? (
            <motion.div
              key="auth"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="flex min-h-dvh flex-col"
            >
              <AuthFlow />
            </motion.div>
          ) : !role ? (
            <motion.div
              key="role"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
              className="flex min-h-dvh flex-col"
            >
              <RoleSelector />
            </motion.div>
          ) : role === 'passenger' ? (
            <motion.div
              key="passenger"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="flex min-h-dvh flex-col"
            >
              <PassengerApp />
            </motion.div>
          ) : (
            <motion.div
              key="driver"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="flex min-h-dvh flex-col"
            >
              <DriverApp />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <AppSplash visible={showSplash} />
      <AppToaster />
    </>
  )
}

export function AvitApp() {
  return (
    <ErrorBoundary>
      <div className="min-h-dvh bg-[#040605]">
        <RootRouter />
      </div>
    </ErrorBoundary>
  )
}
