import { getInstallId } from '@/lib/storage'
import { LOCATION_TIMEOUT_MS } from '@/lib/config'
import type { GeoPoint } from '@/lib/types'

export type LocationFailure = 'denied' | 'unavailable' | 'timeout' | 'unsupported'

export interface LocationResult {
  point: GeoPoint | null
  failure: LocationFailure | null
}

export function isNative(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const capacitor = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor
    return Boolean(capacitor?.isNativePlatform?.())
  } catch {
    return false
  }
}

export function deviceType(): string {
  return isNative() ? 'android' : 'web'
}

function failureFromCode(code: number | undefined): LocationFailure {
  if (code === 1) return 'denied'
  if (code === 3) return 'timeout'
  return 'unavailable'
}

async function nativePosition(): Promise<LocationResult | null> {
  if (!isNative()) return null
  try {
    const geolocation = await import('@capacitor/geolocation')
    let permissions = await geolocation.Geolocation.checkPermissions()
    if (permissions.location === 'denied') {
      return { point: null, failure: 'denied' }
    }
    if (permissions.location !== 'granted') {
      permissions = await geolocation.Geolocation.requestPermissions({ permissions: ['location'] })
    }
    if (permissions.location === 'denied') {
      return { point: null, failure: 'denied' }
    }
    const position = await geolocation.Geolocation.getCurrentPosition({
      enableHighAccuracy: true,
      timeout: LOCATION_TIMEOUT_MS,
      maximumAge: 30000,
    })
    return {
      point: { lat: position.coords.latitude, lng: position.coords.longitude },
      failure: null,
    }
  } catch (error) {
    const code = (error as { code?: number }).code
    return { point: null, failure: failureFromCode(code) }
  }
}

async function webPosition(): Promise<LocationResult> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return { point: null, failure: 'unsupported' }
  }
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          point: { lat: position.coords.latitude, lng: position.coords.longitude },
          failure: null,
        })
      },
      (error) => resolve({ point: null, failure: failureFromCode(error.code) }),
      { enableHighAccuracy: true, timeout: LOCATION_TIMEOUT_MS, maximumAge: 30000 },
    )
  })
}

export async function getCurrentPosition(): Promise<LocationResult> {
  const native = await nativePosition()
  if (native) return native
  return webPosition()
}

export async function initializeNativeShell(): Promise<void> {
  if (!isNative()) return
  try {
    const statusBar = await import('@capacitor/status-bar')
    await statusBar.StatusBar.setStyle({ style: statusBar.Style.Light })
    await statusBar.StatusBar.setBackgroundColor({ color: '#060907' })
  } catch {
    return
  }
}

export async function hideSplashScreen(): Promise<void> {
  if (!isNative()) return
  try {
    const splash = await import('@capacitor/splash-screen')
    await splash.SplashScreen.hide({ fadeOutDuration: 220 })
  } catch {
    return
  }
}

export async function hapticTap(): Promise<void> {
  if (!isNative()) return
  try {
    const haptics = await import('@capacitor/haptics')
    await haptics.Haptics.impact({ style: haptics.ImpactStyle.Light })
  } catch {
    return
  }
}

export async function hapticSuccess(): Promise<void> {
  if (!isNative()) return
  try {
    const haptics = await import('@capacitor/haptics')
    await haptics.Haptics.notification({ type: haptics.NotificationType.Success })
  } catch {
    return
  }
}

export async function exitApp(): Promise<void> {
  if (!isNative()) return
  try {
    const app = await import('@capacitor/app')
    await app.App.exitApp()
  } catch {
    return
  }
}

export async function openExternal(url: string): Promise<void> {
  if (!url) return
  if (isNative()) {
    try {
      const app = await import('@capacitor/app')
      const opener = (app.App as unknown as { openUrl?: (options: { url: string }) => Promise<void> }).openUrl
      if (opener) {
        await opener({ url })
        return
      }
    } catch {
      if (typeof window !== 'undefined') window.open(url, '_system')
      return
    }
  }
  if (typeof window !== 'undefined') window.open(url, '_blank', 'noopener,noreferrer')
}

export interface NativeHandlers {
  onBack: () => void
  onActiveChange: (active: boolean) => void
  onNetworkChange: (online: boolean) => void
}

export function setupNativeListeners(handlers: NativeHandlers): () => void {
  if (!isNative()) return () => undefined
  let disposed = false
  const removers: Array<() => void> = []
  void (async () => {
    try {
      const app = await import('@capacitor/app')
      const back = await app.App.addListener('backButton', () => handlers.onBack())
      const state = await app.App.addListener('appStateChange', ({ isActive }) => handlers.onActiveChange(isActive))
      if (disposed) {
        await back.remove()
        await state.remove()
      } else {
        removers.push(() => {
          void back.remove()
        })
        removers.push(() => {
          void state.remove()
        })
      }
    } catch {
      return
    }
    try {
      const network = await import('@capacitor/network')
      const status = await network.Network.getStatus()
      handlers.onNetworkChange(status.connected)
      const listener = await network.Network.addListener('networkStatusChange', (status) => {
        handlers.onNetworkChange(status.connected)
      })
      if (disposed) {
        await listener.remove()
      } else {
        removers.push(() => {
          void listener.remove()
        })
      }
    } catch {
      return
    }
  })()
  return () => {
    disposed = true
    removers.forEach((remove) => remove())
  }
}

export function installIdentifier(): string {
  return getInstallId()
}
