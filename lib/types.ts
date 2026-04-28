export type Role = 'passenger' | 'driver'

export interface GeoPoint {
  lat: number
  lng: number
}

export interface PlaceSearchResult {
  id: string
  description: string
  main_text: string
  secondary_text: string
  lat: number
  lng: number
}

export interface User {
  id: string | number
  phone_number: string
  full_name: string
  email?: string | null
  is_verified: boolean
  is_driver: boolean
  profile_image?: string | null
  rating?: number
  total_trips?: number
  wallet_balance?: number
  referral_code?: string | null
  fav_places?: string
  created_at?: string
}

export interface DriverProfile {
  id: number
  user_id: number
  license_number: string
  license_expiry: string
  vehicle_make: string
  vehicle_model: string
  vehicle_year: number
  vehicle_plate: string
  vehicle_color: string
  is_online: boolean
  current_lat: number | null
  current_lng: number | null
  rating: number
  total_trips: number
  acceptance_rate: number
  cancellation_rate: number
  pagomovil_phone: string | null
  pagomovil_ci: string | null
  pagomovil_bank: string | null
}

export interface DriverRegistrationPayload {
  license_number: string
  license_expiry: string
  vehicle_make: string
  vehicle_model: string
  vehicle_year: number
  vehicle_plate: string
  vehicle_color: string
  pagomovil_phone: string
  pagomovil_ci: string
  pagomovil_bank: string
}

export interface FavoritePlace {
  id: string
  name: string
  address: string
  coordinates?: GeoPoint
}

export type VehicleType = 'economy' | 'comfort' | 'premium'

export type TripStatus =
  | 'searching'
  | 'driver_assigned'
  | 'driver_arriving'
  | 'in_progress'
  | 'pending_payment'
  | 'waiting_for_rating'
  | 'completed'
  | 'cancelled'

export interface TripPerson {
  name: string
  phone: string
  rating: number
}

export interface DriverVehicle {
  make: string
  model: string
  plate: string
  color: string
}

export interface PagomovilAccount {
  phone: string
  ci: string
  bank: string
}

export interface TripDriver extends TripPerson {
  id?: string | null
  vehicle?: DriverVehicle
  location?: GeoPoint | null
  eta?: number
  pagomovil?: PagomovilAccount | null
}

export interface ActiveTrip {
  id: string
  status: TripStatus
  origin: GeoPoint & { address: string }
  destination: GeoPoint & { address: string }
  driver?: TripDriver | null
  passenger?: TripPerson | null
  price: number
  distance_km: number
  duration_minutes: number
  created_at: string
  payment_method?: string
  vehicle_type?: string
  passenger_payment_confirmed?: boolean
  driver_payment_confirmed?: boolean
  passenger_rated?: boolean
  driver_rated?: boolean
}

export interface AvailableTrip {
  trip_id: string
  id: string
  status: string
  price: number
  estimated_price: number
  estimated_distance: number
  estimated_duration: number
  distance_to_pickup: number
  pickup_eta_minutes: number
  trip_distance: number
  trip_duration: number
  origin_address: string
  destination_address: string
  vehicle_type: string
  payment_method: string
  passenger_name: string
  passenger_phone: string
  passenger_rating: number
  passenger: TripPerson
  origin: { address: string; lat: number; lng: number }
  destination: { address: string; lat: number; lng: number }
  created_at?: string
}

export interface TripHistoryItem {
  trip_id: string
  status: TripStatus
  origin_address: string
  destination_address: string
  total_price: number
  created_at: string
  passenger_rating: number | null
  driver_rating: number | null
  driver?: { name: string; vehicle: string }
  passenger?: { name: string; phone: string }
  vehicle_type?: string
  payment_method?: string
}

export interface DriverStats {
  total_trips: number
  avg_rating: number
  acceptance_rate: number
  cancellation_rate: number
  total_earnings?: number
}

export interface DriverEarningsDay {
  day: string
  date?: string
  earnings: number
  trips: number
}

export interface DriverEarnings {
  period: string
  gross_earnings: number
  platform_fee: number
  driver_earnings: number
  total_trips: number
  avg_per_trip: number
  daily_breakdown: DriverEarningsDay[]
}

export interface PassengerStats {
  total_trips: number
  total_spent: number
  avg_rating: number
  cancelled_trips: number
  member_since?: string | null
}

export interface NotificationItem {
  id: number
  title: string
  message: string
  is_read: boolean | number
  notification_type: string | null
  related_id: string | null
  created_at: string
}

export interface RouteEstimate {
  distanceKm: number
  durationMinutes: number
  price: number
  basePrice: number
  surge: number
  geometry: number[][]
  source: string
  isEstimate: boolean
}

export interface AuthSession {
  access_token: string
  token_type: string
  user: User
  driver_profile: DriverProfile | null
}
