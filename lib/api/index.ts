import { apiRequest } from '@/lib/api/client'
import { toActiveTrip, toAvailableTrips } from '@/lib/api/normalize'
import type { AuthSession, DriverProfile, NotificationItem, PassengerStats, User } from '@/lib/types'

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

