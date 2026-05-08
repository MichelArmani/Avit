import { create } from 'zustand'

import { authApi, driverApi, passengerApi } from '@/lib/api'
import { setUnauthorizedHandler } from '@/lib/api/client'
import { parseFavorites } from '@/lib/format'
import { reversePoint } from '@/lib/geo'
import { getCurrentPosition } from '@/lib/platform'
import { storage, StorageKeys } from '@/lib/storage'
import type { ActiveTrip, AuthSession, AvailableTrip, DriverProfile, FavoritePlace, GeoPoint, Role, User } from '@/lib/types'

export type LocationStatus = 'idle' | 'locating' | 'ready' | 'denied' | 'error'

interface PersistedSession {
  user: User
  driverProfile: DriverProfile | null
  role: Role | null
  onlineSince: number | null
}

interface AppState {
  ready: boolean
  token: string | null
  user: User | null
  driverProfile: DriverProfile | null
  role: Role | null
  isOnline: boolean
  onlineSince: number | null
  activeTrip: ActiveTrip | null
  availableTrips: AvailableTrip[]
  pendingTrip: AvailableTrip | null
  favorites: FavoritePlace[]
  favoritesLoaded: boolean
  location: GeoPoint | null
  locationLabel: string
  locationStatus: LocationStatus
  unreadNotifications: number
  hydrate: () => void
  startSession: (session: AuthSession) => void
  clearSession: (notifyServer?: boolean) => void
  setUser: (user: User) => void
  setDriverProfile: (profile: DriverProfile | null) => void
  setRole: (role: Role | null) => void
  setOnline: (online: boolean) => void
  setActiveTrip: (trip: ActiveTrip | null) => void
  setAvailableTrips: (trips: AvailableTrip[]) => void
  setPendingTrip: (trip: AvailableTrip | null) => void
  clearTransient: () => void
  refreshProfile: () => Promise<User | null>
  refreshDriverProfile: () => Promise<DriverProfile | null>
  saveFavorites: (places: FavoritePlace[]) => Promise<{ ok: boolean; error?: string }>
  refreshLocation: () => Promise<void>
  setLocation: (point: GeoPoint, label?: string) => void
  setUnreadNotifications: (count: number) => void
}

function normalizeUser(raw: User): User {
  return {
    ...raw,
    is_verified: Boolean(raw.is_verified),
    is_driver: Boolean(raw.is_driver),
    rating: Number(raw.rating ?? 5),
    total_trips: Number(raw.total_trips ?? 0),
    wallet_balance: Number(raw.wallet_balance ?? 0),
    fav_places: typeof raw.fav_places === 'string' ? raw.fav_places : '',
  }
}

function persist(current: Pick<AppState, 'user' | 'driverProfile' | 'role' | 'onlineSince'>): void {
  if (!current.user) return
  const payload: PersistedSession = {
    user: current.user,
    driverProfile: current.driverProfile,
    role: current.role,
    onlineSince: current.onlineSince,
  }
  storage.setJSON(StorageKeys.session, payload)
}

function readPersisted(): PersistedSession | null {
  const value = storage.getJSON<PersistedSession | null>(StorageKeys.session, null)
  if (!value || !value.user) return null
  return value
}

export const useAppStore = create<AppState>()((set, get) => ({
  ready: false,
  token: null,
  user: null,
  driverProfile: null,
  role: null,
  isOnline: false,
  onlineSince: null,
  activeTrip: null,
  availableTrips: [],
  pendingTrip: null,
  favorites: [],
  favoritesLoaded: false,
  location: null,
  locationLabel: '',
  locationStatus: 'idle',
  unreadNotifications: 0,

  hydrate: () => {
    if (get().ready) return
    const token = storage.get(StorageKeys.token)
    const session = readPersisted()
    if (!token || !session) {
      set({ ready: true })
      return
    }
    const user = normalizeUser(session.user)
    set({
      ready: true,
      token,
      user,
      driverProfile: session.driverProfile ?? null,
      role: session.role ?? null,
      onlineSince: session.onlineSince ?? null,
      isOnline: Boolean(session.driverProfile?.is_online),
      favorites: parseFavorites(user.fav_places),
    })
  },

  startSession: (session) => {
    const user = normalizeUser(session.user)
    storage.set(StorageKeys.token, session.access_token)
    const next: Partial<AppState> = {
      ready: true,
      token: session.access_token,
      user,
      driverProfile: session.driver_profile ?? null,
      role: null,
      isOnline: false,
      onlineSince: null,
      activeTrip: null,
      availableTrips: [],
      pendingTrip: null,
      favorites: parseFavorites(user.fav_places),
      favoritesLoaded: true,
      unreadNotifications: 0,
    }
    set(next)
    persist({
      user,
      driverProfile: session.driver_profile ?? null,
      role: null,
      onlineSince: null,
    })
  },

  clearSession: (notifyServer = true) => {
    if (notifyServer && get().token) {
      void authApi.logout()
    }
    storage.remove(StorageKeys.token)
    storage.remove(StorageKeys.session)
    set({
      token: null,
      user: null,
      driverProfile: null,
      role: null,
      isOnline: false,
      onlineSince: null,
      activeTrip: null,
      availableTrips: [],
      pendingTrip: null,
      favorites: [],
      favoritesLoaded: false,
      unreadNotifications: 0,
      locationStatus: 'idle',
      locationLabel: '',
    })
  },

  setUser: (user) => {
    const normalized = normalizeUser(user)
    set({ user: normalized, favorites: parseFavorites(normalized.fav_places) })
    persist({ user: normalized, driverProfile: get().driverProfile, role: get().role, onlineSince: get().onlineSince })
  },

  setDriverProfile: (profile) => {
    const isOnline = Boolean(profile?.is_online)
    const onlineSince = isOnline ? get().onlineSince ?? Date.now() : null
    set({ driverProfile: profile, isOnline, onlineSince })
    persist({ user: get().user, driverProfile: profile, role: get().role, onlineSince })
  },

  setRole: (role) => {
    set({ role })
    persist({ user: get().user, driverProfile: get().driverProfile, role, onlineSince: get().onlineSince })
  },

  setOnline: (online) => {
    const onlineSince = online ? get().onlineSince ?? Date.now() : null
    set({ isOnline: online, onlineSince })
    const profile = get().driverProfile
    if (profile) set({ driverProfile: { ...profile, is_online: online } })
    persist({ user: get().user, driverProfile: get().driverProfile, role: get().role, onlineSince })
  },

  setActiveTrip: (trip) => set({ activeTrip: trip }),
  setAvailableTrips: (trips) => set({ availableTrips: trips }),
  setPendingTrip: (trip) => set({ pendingTrip: trip }),

  clearTransient: () => set({ activeTrip: null, availableTrips: [], pendingTrip: null }),

  refreshProfile: async () => {
    const result = await passengerApi.getProfile()
    if (!result.ok) return null
    const user = normalizeUser(result.data)
    set({ user, favorites: parseFavorites(user.fav_places), favoritesLoaded: true })
    persist({ user, driverProfile: get().driverProfile, role: get().role, onlineSince: get().onlineSince })
    return user
  },

  refreshDriverProfile: async () => {
    const result = await driverApi.getProfile()
    if (!result.ok) return null
    const profile = result.data
    const isOnline = Boolean(profile?.is_online)
    const onlineSince = isOnline ? get().onlineSince ?? Date.now() : null
    set({ driverProfile: profile, isOnline, onlineSince })
    persist({ user: get().user, driverProfile: profile, role: get().role, onlineSince })
    return profile
  },

  saveFavorites: async (places) => {
    const previous = get().favorites
    const trimmed = places.slice(0, 20)
    set({ favorites: trimmed })
    const serialized = JSON.stringify(trimmed)
    const result = await passengerApi.updateFavorites(serialized)
    if (!result.ok) {
      set({ favorites: previous })
      return { ok: false, error: result.error }
    }
    const user = get().user
    if (user) {
      const updated = { ...user, fav_places: serialized }
      set({ user: updated })
      persist({ user: updated, driverProfile: get().driverProfile, role: get().role, onlineSince: get().onlineSince })
    }
    return { ok: true }
  },

  refreshLocation: async () => {
    if (get().locationStatus === 'locating') return
    set({ locationStatus: 'locating' })
    const result = await getCurrentPosition()
    if (!result.point) {
      set({ locationStatus: result.failure === 'denied' ? 'denied' : 'error' })
      return
    }
    set({ location: result.point, locationStatus: 'ready' })
    const address = await reversePoint(result.point)
    if (address) set({ locationLabel: address })
  },

  setLocation: (point, label) => {
    set({ location: point, locationStatus: 'ready' })
    if (label) set({ locationLabel: label })
  },

  setUnreadNotifications: (count) => set({ unreadNotifications: Math.max(0, count) }),
}))

setUnauthorizedHandler(() => {
  const state = useAppStore.getState()
  if (!state.token) return
  storage.remove(StorageKeys.token)
  storage.remove(StorageKeys.session)
  useAppStore.setState({
    token: null,
    user: null,
    driverProfile: null,
    role: null,
    isOnline: false,
    onlineSince: null,
    activeTrip: null,
    availableTrips: [],
    pendingTrip: null,
    favorites: [],
    favoritesLoaded: false,
    unreadNotifications: 0,
  })
})

export const selectIsAuthenticated = (state: AppState): boolean => Boolean(state.token && state.user)
