import type { FavoritePlace } from '@/lib/types'

export function money(value: number | string | null | undefined): string {
  const amount = Number(value ?? 0)
  if (!Number.isFinite(amount)) return '$0.00'
  return `$${amount.toFixed(2)}`
}

export function decimal(value: number | null | undefined, digits = 1): string {
  const amount = Number(value ?? 0)
  if (!Number.isFinite(amount)) return '0'
  return amount.toFixed(digits)
}

export function distance(value: number | null | undefined): string {
  const km = Number(value ?? 0)
  if (!Number.isFinite(km) || km <= 0) return '0 km'
  if (km < 1) return `${Math.round(km * 1000)} m`
  return `${km.toFixed(1)} km`
}

export function duration(value: number | null | undefined): string {
  const minutes = Math.round(Number(value ?? 0))
  if (!Number.isFinite(minutes) || minutes <= 0) return '0 min'
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`
}

export function minutesLabel(value: number | null | undefined): string {
  const minutes = Math.max(0, Math.round(Number(value ?? 0)))
  if (minutes <= 0) return 'Ahora'
  return `${minutes} min`
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return 'Sin fecha'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Sin fecha'
  return new Intl.DateTimeFormat('es-VE', { day: '2-digit', month: 'short', year: 'numeric' }).format(date)
}

export function formatTime(value: string | null | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('es-VE', { hour: '2-digit', minute: '2-digit' }).format(date)
}

export function formatDateTime(value: string | null | undefined): string {
  const date = formatDate(value)
  const time = formatTime(value)
  return time ? `${date} · ${time}` : date
}

export function relativeTime(value: string | null | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const diff = date.getTime() - Date.now()
  const formatter = new Intl.RelativeTimeFormat('es', { numeric: 'auto' })
  const minutes = Math.round(diff / 60000)
  if (Math.abs(minutes) < 60) return formatter.format(minutes, 'minute')
  const hours = Math.round(minutes / 60)
  if (Math.abs(hours) < 24) return formatter.format(hours, 'hour')
  const days = Math.round(hours / 24)
  if (Math.abs(days) < 30) return formatter.format(days, 'day')
  return formatDate(value)
}

export function initials(name: string | null | undefined): string {
  if (!name) return 'A'
  const parts = name.trim().split(/\s+/).slice(0, 2)
  return parts.map((part) => part.charAt(0).toUpperCase()).join('') || 'A'
}

export function firstName(name: string | null | undefined): string {
  if (!name) return 'viajero'
  return name.trim().split(/\s+/)[0]
}

export function greeting(date = new Date()): string {
  const hour = date.getHours()
  if (hour < 12) return 'Buenos días'
  if (hour < 19) return 'Buenas tardes'
  return 'Buenas noches'
}

export function shortAddress(address: string | null | undefined): string {
  if (!address) return 'Ubicación actual'
  const parts = address.split(',').map((part) => part.trim()).filter(Boolean)
  return parts.slice(0, 2).join(', ') || address
}

export function normalizePhoneInput(value: string): string {
  const cleaned = value.replace(/[^\d+]/g, '')
  if (cleaned.startsWith('+58')) return cleaned.slice(0, 13)
  if (cleaned.startsWith('58') && cleaned.length > 10) return `+${cleaned.slice(0, 12)}`
  return cleaned.slice(0, 11)
}

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, '')
}

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim())
}

export function isPhone(value: string): boolean {
  const digits = digitsOnly(value)
  if (digits.length === 10) return true
  if (digits.length === 11 && digits.startsWith('0')) return true
  return digits.length === 12 && digits.startsWith('58')
}

export function normalizePhone(value: string): string {
  const digits = digitsOnly(value)
  if (digits.startsWith('58') && digits.length === 12) return `0${digits.slice(2)}`
  return digits
}

export function parseFavorites(raw: string | null | undefined): FavoritePlace[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item) => item && typeof item.name === 'string' && typeof item.address === 'string')
      .map((item, index) => ({
        id: String(item.id ?? index),
        name: String(item.name),
        address: String(item.address),
        coordinates:
          item.coordinates && Number.isFinite(Number(item.coordinates.lat)) && Number.isFinite(Number(item.coordinates.lng))
            ? { lat: Number(item.coordinates.lat), lng: Number(item.coordinates.lng) }
            : undefined,
      }))
      .slice(0, 20)
  } catch {
    return []
  }
}

export function truncate(value: string | null | undefined, max = 40): string {
  if (!value) return ''
  if (value.length <= max) return value
  return `${value.slice(0, max - 1)}…`
}
