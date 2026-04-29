import type { ActiveTrip, AvailableTrip, TripStatus } from '@/lib/types'

const STATUS_ALIASES: Record<string, TripStatus> = {
  searching: 'searching',
  driver_assigned: 'driver_assigned',
  driver_arriving: 'driver_arriving',
  in_progress: 'in_progress',
  pending_payment: 'pending_payment',
  waiting_for_payment: 'pending_payment',
  waiting_for_rating: 'waiting_for_rating',
  completed: 'completed',
  cancelled: 'cancelled',
  canceled: 'cancelled',
}

export function normalizeTripStatus(value: unknown): TripStatus {
  const key = typeof value === 'string' ? value.toLowerCase() : ''
  return STATUS_ALIASES[key] ?? 'searching'
}

function numberOr(value: unknown, fallback = 0): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function textOr(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

export function toActiveTrip(raw: unknown): ActiveTrip | null {
  if (!raw || typeof raw !== 'object') return null
  const value = raw as Record<string, unknown>
  const id = value.id ?? value.trip_id
  if (!id) return null
  const origin = (value.origin ?? {}) as Record<string, unknown>
  const destination = (value.destination ?? {}) as Record<string, unknown>
  const driver = value.driver && typeof value.driver === 'object' ? (value.driver as ActiveTrip['driver']) : null
  const passenger =
    value.passenger && typeof value.passenger === 'object' ? (value.passenger as ActiveTrip['passenger']) : null

  return {
    id: String(id),
    status: normalizeTripStatus(value.status),
    origin: {
      lat: numberOr(origin.lat ?? value.origin_lat),
      lng: numberOr(origin.lng ?? value.origin_lng),
      address: textOr(origin.address ?? value.origin_address, 'Recogida'),
    },
    destination: {
      lat: numberOr(destination.lat ?? value.dest_lat),
      lng: numberOr(destination.lng ?? value.dest_lng),
      address: textOr(destination.address ?? value.destination_address ?? value.dest_address, 'Destino'),
    },
    driver: driver ?? null,
    passenger: passenger ?? null,
    price: numberOr(value.price ?? value.estimated_price),
    distance_km: numberOr(value.distance_km ?? value.estimated_distance ?? value.trip_distance),
    duration_minutes: numberOr(value.duration_minutes ?? value.estimated_duration ?? value.trip_duration),
    created_at: textOr(value.created_at, new Date().toISOString()),
    payment_method: textOr(value.payment_method, 'cash'),
    vehicle_type: textOr(value.vehicle_type, 'economy'),
    passenger_payment_confirmed: Boolean(value.passenger_payment_confirmed),
    driver_payment_confirmed: Boolean(value.driver_payment_confirmed),
    passenger_rated: Boolean(value.passenger_rated ?? value.passenger_rated_at),
    driver_rated: Boolean(value.driver_rated ?? value.driver_rated_at),
  }
}

export function toAvailableTrips(raw: unknown): AvailableTrip[] {
  if (!Array.isArray(raw)) return []
  const result: AvailableTrip[] = []
  raw.forEach((item) => {
    if (!item || typeof item !== 'object') return
    const value = item as Record<string, unknown>
    const id = value.trip_id ?? value.id
    if (!id) return
    const origin = (value.origin ?? {}) as Record<string, unknown>
    const destination = (value.destination ?? {}) as Record<string, unknown>
    const passenger = (value.passenger ?? {}) as Record<string, unknown>
    result.push({
      trip_id: String(id),
      id: String(id),
      status: textOr(value.status, 'searching'),
      price: numberOr(value.price ?? value.estimated_price),
      estimated_price: numberOr(value.estimated_price ?? value.price),
      estimated_distance: numberOr(value.estimated_distance),
      estimated_duration: numberOr(value.estimated_duration),
      distance_to_pickup: numberOr(value.distance_to_pickup),
      pickup_eta_minutes: numberOr(value.pickup_eta_minutes),
      trip_distance: numberOr(value.trip_distance ?? value.estimated_distance),
      trip_duration: numberOr(value.trip_duration ?? value.estimated_duration),
      origin_address: textOr(value.origin_address ?? origin.address, 'Recogida'),
      destination_address: textOr(value.destination_address ?? destination.address, 'Destino'),
      vehicle_type: textOr(value.vehicle_type, 'economy'),
      payment_method: textOr(value.payment_method, 'cash'),
      passenger_name: textOr(value.passenger_name ?? passenger.name, 'Pasajero'),
      passenger_phone: textOr(value.passenger_phone ?? passenger.phone, ''),
      passenger_rating: numberOr(value.passenger_rating ?? passenger.rating, 5),
      passenger: {
        name: textOr(passenger.name ?? value.passenger_name, 'Pasajero'),
        phone: textOr(passenger.phone ?? value.passenger_phone, ''),
        rating: numberOr(passenger.rating ?? value.passenger_rating, 5),
      },
      origin: {
        address: textOr(origin.address ?? value.origin_address, 'Recogida'),
        lat: numberOr(origin.lat),
        lng: numberOr(origin.lng),
      },
      destination: {
        address: textOr(destination.address ?? value.destination_address, 'Destino'),
        lat: numberOr(destination.lat),
        lng: numberOr(destination.lng),
      },
      created_at: textOr(value.created_at),
    })
  })
  return result
}
