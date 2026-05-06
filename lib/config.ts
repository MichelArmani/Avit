import { appConfig, platformCommissionRate, resolvedMapProvider, resolvedTileUrl } from '@/config/app.config'

export const APP_VERSION = appConfig.app.version

export const API_BASE_URL = appConfig.api.baseUrl.replace(/\/+$/, '')

export const MAP_PROVIDER = resolvedMapProvider()

export const MAP_STYLE_URL = appConfig.map.styleUrl

export const MAP_TILES_URL = resolvedTileUrl()

export const MAP_ATTRIBUTION = appConfig.map.tileAttribution

export const SUPPORT_PHONE = appConfig.app.supportPhone

export const SUPPORT_WHATSAPP = appConfig.app.supportWhatsapp

export const SUPPORT_EMAIL = appConfig.app.supportEmail

export const DEFAULT_CENTER = { lat: appConfig.map.defaultCenterLat, lng: appConfig.map.defaultCenterLng }

export const REQUEST_TIMEOUT_MS = appConfig.api.timeoutMs

export const LOCATION_TIMEOUT_MS = 15000

export const SEARCH_DEBOUNCE_MS = 450

export const AVAILABLE_TRIPS_POLL_INTERVAL_MS = appConfig.trips.availableTripsPollIntervalMs

export const TRIP_POLL_INTERVAL_MS = appConfig.trips.pollIntervalMs

export const DRIVER_LOCATION_INTERVAL_MS = appConfig.trips.driverLocationIntervalMs

export const NOTIFICATIONS_POLL_INTERVAL_MS = appConfig.trips.notificationsPollIntervalMs

export const TRIP_REQUEST_WINDOW_SECONDS = appConfig.trips.requestWindowSeconds

export const MAX_FAVORITE_PLACES = appConfig.trips.maxFavoritePlaces

export const PLATFORM_COMMISSION = platformCommissionRate
