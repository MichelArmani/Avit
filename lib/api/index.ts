import { apiRequest } from '@/lib/api/client'
import { toActiveTrip, toAvailableTrips } from '@/lib/api/normalize'
import type {
  AuthSession,
  DriverEarnings,
  DriverProfile,
  DriverRegistrationPayload,
  DriverStats,
  NotificationItem,
  PassengerStats,
  PlaceSearchResult,
  TripHistoryItem,
  User,
} from '@/lib/types'

interface RouteResponse {
  distance_km: number
  duration_minutes: number
  price_estimate: number
  base_price: number
  surge_multiplier: number
  geometry: number[][]
  polyline?: string
  source?: string
  is_estimate?: boolean
}

interface TripRequestPayload {
  origin_lat: number
  origin_lng: number
  dest_lat: number
  dest_lng: number
  origin_address: string
  dest_address: string
  vehicle_type: string
  payment_method: string
  estimated_price?: number
  estimated_distance?: number
  estimated_duration?: number
}

interface TripRequestResponse {
  trip_id: string
  status: string
  estimated_price: number
  estimated_distance: number
  estimated_duration: number
}

interface PaymentInfoResponse {
  pagomovil: { phone: string; ci: string; bank: string }
  amount: number
  driver_name: string
}

export const authApi = {
  login: (identifier: string, password: string) =>
    apiRequest<AuthSession>('/auth/login', {
      method: 'POST',
      auth: false,
      body: { identifier, phone_number: identifier, email: identifier, password },
    }),
  register: (payload: { phone_number: string; full_name: string; email?: string; password: string }) =>
    apiRequest<{ message?: string; verification_required?: boolean; dev_code?: string }>('/auth/register', {
      method: 'POST',
      auth: false,
      body: payload,
    }),
  verifyPhone: (phoneNumber: string, code: string) =>
    apiRequest<{ verified: boolean }>('/auth/verify-phone', {
      method: 'POST',
      auth: false,
      body: { phone_number: phoneNumber, identifier: phoneNumber, code },
    }),
  resendCode: (phoneNumber: string) =>
    apiRequest<{ message?: string; dev_code?: string }>('/auth/resend-code', {
      method: 'POST',
      auth: false,
      body: { phone_number: phoneNumber, identifier: phoneNumber },
    }),
  completeRegistration: (payload: {
    phone_number: string
    full_name: string
    email?: string
    password: string
  }) =>
    apiRequest<AuthSession>('/auth/complete-registration', {
      method: 'POST',
      auth: false,
      body: payload,
    }),
  requestPasswordReset: (identifier: string) =>
    apiRequest<{ message?: string; dev_code?: string }>('/auth/password-reset/request', {
      method: 'POST',
      auth: false,
      body: { identifier, phone_number: identifier, email: identifier },
    }),
  confirmPasswordReset: (payload: { identifier: string; code: string; new_password: string }) =>
    apiRequest<{ message?: string }>('/auth/password-reset/confirm', {
      method: 'POST',
      auth: false,
      body: payload,
    }),
  requestEmailVerification: (email: string) =>
    apiRequest<{ message?: string; dev_code?: string }>('/auth/email/request-verification', {
      method: 'POST',
      body: { email },
    }),
  confirmEmailVerification: (email: string, code: string) =>
    apiRequest<User>('/auth/email/confirm', { method: 'POST', body: { email, code } }),
  logout: () => apiRequest<{ message?: string }>('/auth/logout', { method: 'POST' }),
}

export const passengerApi = {
  getProfile: () => apiRequest<User>('/passenger/profile'),
  updateProfile: (payload: {
    full_name?: string
    email?: string
    profile_image?: string | null
    fav_places?: string
  }) => apiRequest<User>('/passenger/profile', { method: 'PUT', body: payload }),
  updateFavorites: (fav: string) =>
    apiRequest<{ fav: string }>('/passenger/favplace', { method: 'PUT', body: { fav } }),
  getStats: () => apiRequest<PassengerStats>('/passenger/stats'),
}

export const driverApi = {
  register: (payload: DriverRegistrationPayload) =>
    apiRequest<DriverProfile>('/driver/register', { method: 'POST', body: payload }),
  getProfile: () => apiRequest<DriverProfile | null>('/driver/profile'),
  updateProfile: (payload: Partial<DriverRegistrationPayload>) =>
    apiRequest<DriverProfile | null>('/driver/profile', { method: 'PUT', body: payload }),
  toggleOnline: () => apiRequest<{ is_online: boolean }>('/driver/toggle-online', { method: 'POST' }),
  updateLocation: (latitude: number, longitude: number) =>
    apiRequest<{ message?: string }>('/driver/location', {
      method: 'POST',
      body: { latitude, longitude },
    }),
  getAvailableTrips: async () => {
    const result = await apiRequest<{ trips: unknown; count?: number; driver_online?: boolean }>(
      '/driver/available-trips',
    )
    if (!result.ok) return result
    return {
      ok: true as const,
      data: {
        trips: toAvailableTrips(result.data?.trips),
        count: result.data?.count ?? 0,
        driver_online: Boolean(result.data?.driver_online),
      },
    }
  },
  acceptTrip: async (tripId: string) => {
    const result = await apiRequest<unknown>(`/driver/trips/${tripId}/accept`, { method: 'POST' })
    if (!result.ok) return result
    return { ok: true as const, data: toActiveTrip(result.data) }
  },
  rejectTrip: (tripId: string) =>
    apiRequest<{ message?: string }>(`/driver/trips/${tripId}/reject`, { method: 'POST' }),
  cancelTrip: (tripId: string, reason: string) =>
    apiRequest<{ message?: string }>(`/driver/trips/${tripId}/cancel`, { method: 'POST', body: { reason } }),
  startTrip: async (tripId: string) => {
    const result = await apiRequest<unknown>(`/driver/trips/${tripId}/start`, { method: 'POST' })
    if (!result.ok) return result
    return { ok: true as const, data: toActiveTrip(result.data) }
  },
  completeTrip: (tripId: string) =>
    apiRequest<{ id: string; status: string }>(`/driver/trips/${tripId}/complete`, { method: 'POST' }),
  confirmPayment: (tripId: string) =>
    apiRequest<{ id: string; status: string }>(`/driver/trips/${tripId}/confirm-payment`, { method: 'POST' }),
  getCurrentTrip: async () => {
    const result = await apiRequest<unknown>('/driver/current-trip')
    if (!result.ok) return result
    return { ok: true as const, data: toActiveTrip(result.data) }
  },
  getHistory: (skip = 0, limit = 30, status?: string) =>
    apiRequest<{ trips: TripHistoryItem[]; total: number }>('/driver/history', {
      query: { skip, limit, status },
    }),
  getEarnings: (period: 'today' | 'week' | 'month') =>
    apiRequest<DriverEarnings>('/driver/earnings', { query: { period } }),
  getStats: () => apiRequest<DriverStats>('/driver/stats'),
}

export const tripsApi = {
  calculateRoute: async (
    origin: { lat: number; lng: number },
    destination: { lat: number; lng: number },
    vehicleType: string,
  ) => {
    const result = await apiRequest<RouteResponse>('/trips/calculate-route', {
      method: 'POST',
      body: {
        origin_lat: origin.lat,
        origin_lng: origin.lng,
        dest_lat: destination.lat,
        dest_lng: destination.lng,
        vehicle_type: vehicleType,
      },
    })
    if (!result.ok) return result
    const value = result.data
    return {
      ok: true as const,
      data: {
        distanceKm: Number(value?.distance_km ?? 0),
        durationMinutes: Number(value?.duration_minutes ?? 0),
        price: Number(value?.price_estimate ?? 0),
        basePrice: Number(value?.base_price ?? 0),
        surge: Number(value?.surge_multiplier ?? 1),
        geometry: Array.isArray(value?.geometry) ? value.geometry : [],
        source: value?.source ?? 'estimate',
        isEstimate: Boolean(value?.is_estimate),
      },
    }
  },
  requestTrip: (payload: TripRequestPayload) =>
    apiRequest<TripRequestResponse>('/trips/request', { method: 'POST', body: payload }),
  getCurrentTrip: async () => {
    const result = await apiRequest<unknown>('/trips/current')
    if (!result.ok) return result
    return { ok: true as const, data: toActiveTrip(result.data) }
  },
  getHistory: (skip = 0, limit = 30, status?: string) =>
    apiRequest<{ trips: TripHistoryItem[]; total: number }>('/trips/history', {
      query: { skip, limit, status },
    }),
  cancelTrip: (tripId: string, reason?: string) =>
    apiRequest<{ message?: string }>(`/trips/${tripId}/cancel`, {
      method: 'POST',
      body: { reason },
    }),
  rateTrip: (tripId: string, rating: number, comment?: string) =>
    apiRequest<{ message?: string }>(`/trips/${tripId}/rate`, {
      method: 'POST',
      body: { rating, comment },
    }),
  confirmPayment: (tripId: string) =>
    apiRequest<{ id: string; status: string }>(`/trips/passenger/trips/${tripId}/confirm-payment`, {
      method: 'POST',
    }),
  getPaymentInfo: (tripId: string) =>
    apiRequest<PaymentInfoResponse>(`/trips/passenger/payment-info/${tripId}`),
}

export const notificationsApi = {
  getAll: (skip = 0, limit = 30) =>
    apiRequest<{ notifications: NotificationItem[]; total: number; unread: number }>('/notifications', {
      query: { skip, limit },
    }),
  markRead: (notificationId?: number) =>
    apiRequest<{ message?: string }>('/notifications/mark-read', {
      method: 'POST',
      body: notificationId ? { notification_id: notificationId } : {},
    }),
  registerToken: (deviceToken: string, deviceType: string, appVersion: string) =>
    apiRequest<{ message?: string }>('/notifications/register-token', {
      method: 'POST',
      body: { device_token: deviceToken, device_type: deviceType, app_version: appVersion },
    }),
}

export const geoApi = {
  search: async (query: string, near?: { lat: number; lng: number } | null, signal?: AbortSignal) => {
    const result = await apiRequest<{ results: PlaceSearchResult[] }>('/geo/search', {
      query: { q: query, lat: near?.lat, lng: near?.lng },
      signal,
      auth: false,
      timeoutMs: 12000,
    })
    if (!result.ok) return result
    return { ok: true as const, data: result.data?.results ?? [] }
  },
  reverse: async (point: { lat: number; lng: number }, signal?: AbortSignal) => {
    const result = await apiRequest<{ address: string; lat: number; lng: number }>('/geo/reverse', {
      query: { lat: point.lat, lng: point.lng },
      signal,
      auth: false,
      timeoutMs: 12000,
    })
    if (!result.ok) return result
    return { ok: true as const, data: result.data }
  },
}
