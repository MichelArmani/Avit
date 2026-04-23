/**
 * ============================================================================
 *  AVIT · CONFIGURACIÓN CENTRAL DE LA APLICACIÓN
 * ============================================================================
 *
 *  Este es EL archivo de configuración del frontend (web + Android).
 *  Todo lo que se pueda ajustar de la app se cambia aquí. No hace falta tocar
 *  componentes ni el backend para cambiar un comportamiento de la interfaz.
 *
 *  IMPORTANTE
 *  ----------
 *  · Los valores de aquí se compilan DENTRO de la app: son públicos. Nunca
 *    pongas contraseñas, secretos ni claves privadas en este archivo.
 *  · Las API keys NO se escriben aquí: se escriben una sola vez, en el
 *    bloque `apiKeys` de abajo (o en el archivo `.env`, ver `.env.example`).
 *    Las que empiezan con `NEXT_PUBLIC_` son claves de navegador (Google Maps,
 *    MapTiler, Mapbox...) y por eso son visibles para el usuario final; prográmalas
 *    restringidas por dominio y por API en la consola del proveedor.
 *  · El backend (Flask) tiene SU PROPIO archivo de configuración:
 *    `backend/config/app.config.py`. Las dos partes comparten la elección de
 *    proveedor de mapas mediante la variable `NEXT_PUBLIC_MAP_PROVIDER`.
 *  · Después de cambiar algo aquí hay que reconstruir:
 *        pnpm build              (web → carpeta out/)
 *        pnpm android:sync       (web + copia a Android)
 * ============================================================================
 */

/* ==========================================================================
 * 1. TIPOS
 * ========================================================================== */

/** Tipo de inicio de sesión. 0 = correo electrónico · 1 = teléfono. */
export type LoginMethod = 0 | 1

/**
 * Proveedor de mapas.
 *  · 'leaflet'      → Leaflet + teselas OSM/MapTiler/Mapbox, búsqueda Nominatim (gratis)
 *  · 'google'       → Google Maps JS API + Places (requiere API key)
 *  · 'maplibre'     → MapLibre GL + estilo vectorial (MapTiler, Mapbox, Stadia...)
 *  · 'auto'         → usa Google si hay API key, si no Leaflet
 */
export type MapProvider = 'leaflet' | 'google' | 'maplibre' | 'auto'

/** Proveedor de geocodificación (búsqueda de direcciones y reverse geocoding). */
export type GeocodingProvider = 'nominatim' | 'google' | 'mapbox' | 'locationiq' | 'auto'

/** Proveedor de rutas (trazado del viaje en el mapa). */
export type RoutingProvider = 'osrm' | 'google' | 'mapbox' | 'none'

/** Proveedor de SMS para los códigos de verificación. */
export type SmsProvider = 'generic' | 'twilio' | 'vonage' | 'messagebird' | 'none'

/** Proveedor de correo para verificación / recuperación de contraseña. */
export type EmailProvider = 'smtp' | 'sendgrid' | 'mailgun' | 'resend' | 'none'

/** Moneda mostrada al usuario. */
export type CurrencyCode = 'USD' | 'EUR' | 'VES' | 'COP' | 'ARS' | 'MXN' | 'CLP' | 'PEN' | 'BRL'

/** Tema visual de la app. */
export type ThemeMode = 'dark' | 'light' | 'system'

/** Tamaño de los textos. */
export type FontScale = 'compact' | 'normal' | 'large'

/** Ambiente de ejecución. */
export type Environment = 'development' | 'staging' | 'production'

export interface AppConfig {
  /* ---- Identidad ---------------------------------------------------- */
  app: {
    name: string
    shortName: string
    tagline: string
    description: string
    version: string
    environment: Environment
    supportPhone: string
    supportWhatsapp: string
    supportEmail: string
    website: string
    legalUrlTerms: string
    legalUrlPrivacy: string
    legalUrlRefund: string
    companyName: string
    companyTaxId: string
    copyrightYear: number
  }

  /* ---- Red y API ---------------------------------------------------- */
  api: {
    baseUrl: string
    timeoutMs: number
    retries: number
    retryDelayMs: number
    offlineBanner: boolean
    logRequests: boolean
  }

  /* ---- Autenticación ------------------------------------------------ */
  auth: {
    login: LoginMethod
    allowEmailLogin: boolean
    allowPhoneLogin: boolean
    allowPasswordLogin: boolean
    allowOtpLogin: boolean
    requireVerificationAfterRegister: boolean
    requireVerificationOnLogin: boolean
    showSmsCodeVerificationInLoginScreen: boolean
    showSmsCodeVerificationInRegister: boolean
    showEmailVerificationCode: boolean
    /**
     * Muestra en pantalla el código de verificación (SMS o correo) que devuelve
     * el backend cuando NO hay proveedor de SMS/correo configurado.
     * Útil para probar sin gastar SMS. Nunca debe estar activo con un proveedor real.
     */
    showVerificationCodeWhenNoSmsProvider: boolean
    exposeDevCodes: boolean
    minimumPasswordLength: number
    maximumPasswordLength: number
    requireUppercase: boolean
    requireLowercase: boolean
    requireDigit: boolean
    requireSymbol: boolean
    requireTermsAcceptance: boolean
    showOnboarding: boolean
    showRoleSelectorOnRegister: boolean
    allowDriverSelfRegistration: boolean
    allowPasswordReset: boolean
    allowBiometricLogin: boolean
    sessionTimeoutMinutes: number
    autoLogoutOnUnauthorized: boolean
    otpLength: number
    otpResendSeconds: number
    maxLoginAttemptsBeforeLock: number
    lockoutMinutes: number
    defaultRole: 'passenger' | 'driver' | 'ask'
  }

  /* ---- Mapas -------------------------------------------------------- */
  map: {
    provider: MapProvider
    geocoding: GeocodingProvider
    routing: RoutingProvider
    defaultCenterLat: number
    defaultCenterLng: number
    defaultZoom: number
    minZoom: number
    maxZoom: number
    tileUrl: string
    tileAttribution: string
    styleUrl: string
    darkMode: boolean
    showTraffic: boolean
    showNearbyDrivers: number
    showUserLocation: boolean
    followDriver: boolean
    markerAnimation: boolean
    countryRestriction: string
    language: string
    region: string
    paddingBottomPx: number
  }

  /* ---- Viajes ------------------------------------------------------- */
  trips: {
    requestWindowSeconds: number
    pollIntervalMs: number
    availableTripsPollIntervalMs: number
    driverLocationIntervalMs: number
    notificationsPollIntervalMs: number
    maxFavoritePlaces: number
    maxActiveTripsPerPassenger: number
    searchRadiusKm: number
    minDistanceKm: number
    allowScheduledTrips: boolean
    allowCancellation: boolean
    cancellationFreeSeconds: number
    cancellationFeePercent: number
    allowPassengerRating: boolean
    allowDriverRating: boolean
    ratingWindowHours: number
    requirePaymentConfirmation: boolean
    showPriceBeforeConfirm: boolean
    showDriverPhone: boolean
    allowInAppChat: boolean
    allowShareTrip: boolean
    allowSOSButton: boolean
    sosPhone: string
  }

  /* ---- Tarifas ------------------------------------------------------ */
  pricing: {
    currency: CurrencyCode
    commissionPercent: number
    surgeEnabled: boolean
    maxSurgeMultiplier: number
    vehicles: Record<'economy' | 'comfort' | 'premium', VehiclePricing>
    roundingDecimals: number
    showBreakdown: boolean
    minimumWalletTopUp: number
    maxWalletTopUp: number
  }

  /* ---- Pagos -------------------------------------------------------- */
  payments: {
    methods: { cash: boolean; card: boolean; wallet: boolean; pagomovil: boolean; transfer: boolean }
    defaultMethod: 'cash' | 'card' | 'wallet' | 'pagomovil'
    allowPagoMovil: boolean
    requireDriverPaymentConfirmation: boolean
    allowCardPayments: boolean
    cardProcessor: 'stripe' | 'paypal' | 'mercadopago' | 'none'
    withdrawalEnabled: boolean
    minimumWithdrawal: number
  }

  /* ---- Funciones (features) ---------------------------------------- */
  features: {
    passengerMode: boolean
    driverMode: boolean
    pushNotifications: boolean
    inAppNotifications: boolean
    favorites: boolean
    referrals: boolean
    wallet: boolean
    tripHistory: boolean
    helpCenter: boolean
    legal: boolean
    darkModeToggle: boolean
    languageSelector: boolean
    analytics: boolean
    crashReporting: boolean
    forceUpdate: boolean
    maintenanceMode: boolean
  }

  /* ---- Notificaciones ---------------------------------------------- */
  notifications: {
    provider: 'fcm' | 'onesignal' | 'none'
    sound: boolean
    vibrate: boolean
    badge: boolean
    quietHours: { enabled: boolean; from: string; to: string }
  }

  /* ---- Mantenimiento ------------------------------------------------ */
  maintenance: {
    enabled: boolean
    message: string
    endsAt: string
    allowAdmins: boolean
  }

  /* ---- Actualizaciones ---------------------------------------------- */
  updates: {
    forceUpdate: boolean
    minimumVersion: string
    storeUrlAndroid: string
    storeUrlIos: string
    checkOnStart: boolean
  }

  /* ---- Localización -------------------------------------------------- */
  localization: {
    locale: string
    language: string
    timezone: string
    dateFormat: 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD'
    currency: CurrencyCode
    firstDayOfWeek: 0 | 1
    countryCode: string
    phonePrefix: string
    phoneMask: string
  }

  /* ---- Interfaz ------------------------------------------------------ */
  ui: {
    theme: ThemeMode
    fontScale: FontScale
    accentColor: string
    splashDurationMs: number
    onboardingVersion: number
    haptics: boolean
    animations: boolean
    mapOnHome: boolean
    cardsPerScreen: number
    devMenu: boolean
    showVersionInProfile: boolean
  }

  /* ---- Analítica y errores ------------------------------------------ */
  analytics: {
    provider: 'none' | 'google' | 'mixpanel' | 'amplitude'
    trackScreenViews: boolean
    trackEvents: boolean
    sampleRate: number
  }

  /* ---- Registro de depuración --------------------------------------- */
  debug: {
    verboseLogging: boolean
    showApiErrors: boolean
    showNetworkInspector: boolean
    bypassVerification: boolean
    mockData: boolean
  }

  /* ---- Función de soporte de mayoreo (vehículos, extras) ----------- */
  vehicles: {
    types: Array<{ id: string; label: string; description: string; icon: string; enabled: boolean }>
    maxPassengers: number
    allowPets: boolean
    allowLuggage: boolean
    allowAirConditioning: boolean
    requiredDocuments: string[]
  }

  /* ---- Legal --------------------------------------------------------- */
  legal: {
    termsVersion: string
    privacyVersion: string
    showTermsOnRegister: boolean
    showPrivacyOnRegister: boolean
    cookieConsent: boolean
    dataRetentionDays: number
  }

  /* ---- API KEYS (ÚNICO PUNTO DE ENTRADA) ---------------------------- */
  /**
   * Escribe aquí las claves. Si dejas una vacía se intentará leer de la
   * variable de entorno equivalente (`NEXT_PUBLIC_<NOMBRE>`), definida en
   * `.env` / `.env.local`. Si tampoco existe, la función que la use se
   * desactiva automáticamente sin romper la app.
   */
  apiKeys: {
    googleMaps: string
    googlePlaces: string
    mapbox: string
    mapTiler: string
    stadia: string
    locationIq: string
    openRouteService: string
    osrm: string
    nominatimUserAgent: string
    onesignalAppId: string
    firebaseConfigJson: string
    googleAnalyticsId: string
    mixpanelToken: string
    amplitudeKey: string
    sentryDsn: string
    stripePublishableKey: string
    paypalClientId: string
    mercadoPagoPublicKey: string
    smsApiUrl: string
    smsApiKey: string
    emailApiKey: string
    recaptchaSiteKey: string
  }
}

export interface VehiclePricing {
  enabled: boolean
  label: string
  description: string
  base: number
  perKm: number
  perMin: number
  minimum: number
  capacity: number
}

/* ==========================================================================
 * 2. AYUDANTES DE ENTORNO
 * ========================================================================== */

const env = (value: string | undefined): string => (typeof value === 'string' ? value.trim() : '')

const envNumber = (value: string | undefined, fallback: number): number => {
  const parsed = Number(env(value))
  return Number.isFinite(parsed) && env(value) !== '' ? parsed : fallback
}

const envBool = (value: string | undefined, fallback: boolean): boolean => {
  const raw = env(value).toLowerCase()
  if (!raw) return fallback
  return raw === '1' || raw === 'true' || raw === 'yes' || raw === 'on'
}

/* ==========================================================================
 * 3. CONFIGURACIÓN
 * ========================================================================== */

export const appConfig: AppConfig = {
  /* ------------------------------------------------------------------ */
  app: {
    name: env(process.env.NEXT_PUBLIC_APP_NAME) || 'Avit',
    shortName: 'Avit',
    tagline: 'Pide un viaje en segundos',
    description: 'Pide un viaje en segundos y llega a tu destino con conductores verificados.',
    version: '3.0.0',
    environment: (env(process.env.NEXT_PUBLIC_ENV) as Environment) || 'production',
    supportPhone: env(process.env.NEXT_PUBLIC_SUPPORT_PHONE),
    supportWhatsapp: env(process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP),
    supportEmail: env(process.env.NEXT_PUBLIC_SUPPORT_EMAIL),
    website: env(process.env.NEXT_PUBLIC_WEBSITE) || 'https://avit.app',
    legalUrlTerms: '/legal/terminos',
    legalUrlPrivacy: '/legal/privacidad',
    legalUrlRefund: '/legal/reembolsos',
    companyName: 'Avit',
    companyTaxId: '',
    copyrightYear: new Date().getFullYear(),
  },

  /* ------------------------------------------------------------------ */
  api: {
    baseUrl: env(process.env.NEXT_PUBLIC_API_URL) || 'http://localhost:3001',
    timeoutMs: envNumber(process.env.NEXT_PUBLIC_API_TIMEOUT_MS, 20000),
    retries: 1,
    retryDelayMs: 800,
    offlineBanner: true,
    logRequests: false,
  },

  /* ------------------------------------------------------------------ */
  auth: {
    login: 1, // 0 = correo · 1 = teléfono
    allowEmailLogin: false,
    allowPhoneLogin: true,
    allowPasswordLogin: true,
    allowOtpLogin: false,
    requireVerificationAfterRegister: true,
    requireVerificationOnLogin: false,
    showSmsCodeVerificationInLoginScreen: true,
    showSmsCodeVerificationInRegister: true,
    showEmailVerificationCode: true,
    showVerificationCodeWhenNoSmsProvider: envBool(process.env.NEXT_PUBLIC_SHOW_VERIFICATION_CODE, true),
    exposeDevCodes: envBool(process.env.NEXT_PUBLIC_EXPOSE_DEV_CODES, true),
    minimumPasswordLength: 6,
    maximumPasswordLength: 128,
    requireUppercase: false,
    requireLowercase: false,
    requireDigit: false,
    requireSymbol: false,
    requireTermsAcceptance: true,
    showOnboarding: true,
    showRoleSelectorOnRegister: true,
    allowDriverSelfRegistration: true,
    allowPasswordReset: true,
    allowBiometricLogin: false,
    sessionTimeoutMinutes: 0, // 0 = sin límite (el token caduca en el backend)
    autoLogoutOnUnauthorized: true,
    otpLength: 6,
    otpResendSeconds: 60,
    maxLoginAttemptsBeforeLock: 5,
    lockoutMinutes: 15,
    defaultRole: 'ask',
  },

  /* ------------------------------------------------------------------ */
  map: {
    provider: (env(process.env.NEXT_PUBLIC_MAP_PROVIDER) as MapProvider) || 'leaflet',
    geocoding: (env(process.env.NEXT_PUBLIC_GEOCODING_PROVIDER) as GeocodingProvider) || 'auto',
    routing: (env(process.env.NEXT_PUBLIC_ROUTING_PROVIDER) as RoutingProvider) || 'osrm',
    defaultCenterLat: envNumber(process.env.NEXT_PUBLIC_DEFAULT_LAT, 10.4806),
    defaultCenterLng: envNumber(process.env.NEXT_PUBLIC_DEFAULT_LNG, -66.9036),
    defaultZoom: 14,
    minZoom: 3,
    maxZoom: 19,
    tileUrl: env(process.env.NEXT_PUBLIC_MAP_TILES_URL) || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    tileAttribution: '© OpenStreetMap',
    styleUrl: env(process.env.NEXT_PUBLIC_MAP_STYLE_URL),
    darkMode: true,
    showTraffic: false,
    showNearbyDrivers: 12,
    showUserLocation: true,
    followDriver: true,
    markerAnimation: true,
    countryRestriction: 've',
    language: 'es',
    region: 'VE',
    paddingBottomPx: 300,
  },

  /* ------------------------------------------------------------------ */
  trips: {
    requestWindowSeconds: 15,
    pollIntervalMs: 4000,
    availableTripsPollIntervalMs: 8000,
    driverLocationIntervalMs: 15000,
    notificationsPollIntervalMs: 60000,
    maxFavoritePlaces: 20,
    maxActiveTripsPerPassenger: 1,
    searchRadiusKm: 5,
    minDistanceKm: 0.1,
    allowScheduledTrips: false,
    allowCancellation: true,
    cancellationFreeSeconds: 120,
    cancellationFeePercent: 0,
    allowPassengerRating: true,
    allowDriverRating: true,
    ratingWindowHours: 72,
    requirePaymentConfirmation: true,
    showPriceBeforeConfirm: true,
    showDriverPhone: true,
    allowInAppChat: false,
    allowShareTrip: true,
    allowSOSButton: true,
    sosPhone: env(process.env.NEXT_PUBLIC_SOS_PHONE) || '911',
  },

  /* ------------------------------------------------------------------ */
  pricing: {
    currency: 'USD',
    commissionPercent: 25,
    surgeEnabled: false,
    maxSurgeMultiplier: 2,
    roundingDecimals: 2,
    showBreakdown: true,
    minimumWalletTopUp: 1,
    maxWalletTopUp: 200,
    vehicles: {
      economy: {
        enabled: true,
        label: 'Económico',
        description: 'La opción más accesible',
        base: 1.5,
        perKm: 0.25,
        perMin: 0.1,
        minimum: 2.5,
        capacity: 4,
      },
      comfort: {
        enabled: true,
        label: 'Confort',
        description: 'Más espacio y comodidad',
        base: 2.5,
        perKm: 0.35,
        perMin: 0.15,
        minimum: 4,
        capacity: 4,
      },
      premium: {
        enabled: true,
        label: 'Premium',
        description: 'Vehículos de gama alta',
        base: 4,
        perKm: 0.55,
        perMin: 0.22,
        minimum: 7,
        capacity: 4,
      },
    },
  },

  /* ------------------------------------------------------------------ */
  payments: {
    methods: { cash: true, card: false, wallet: true, pagomovil: true, transfer: false },
    defaultMethod: 'cash',
    allowPagoMovil: true,
    requireDriverPaymentConfirmation: true,
    allowCardPayments: false,
    cardProcessor: 'none',
    withdrawalEnabled: false,
    minimumWithdrawal: 10,
  },

  /* ------------------------------------------------------------------ */
  features: {
    passengerMode: true,
    driverMode: true,
    pushNotifications: false,
    inAppNotifications: true,
    favorites: true,
    referrals: true,
    wallet: true,
    tripHistory: true,
    helpCenter: true,
    legal: true,
    darkModeToggle: false,
    languageSelector: false,
    analytics: false,
    crashReporting: false,
    forceUpdate: false,
    maintenanceMode: false,
  },

  /* ------------------------------------------------------------------ */
  notifications: {
    provider: 'none',
    sound: true,
    vibrate: true,
    badge: true,
    quietHours: { enabled: false, from: '23:00', to: '07:00' },
  },

  /* ------------------------------------------------------------------ */
  maintenance: {
    enabled: false,
    message: 'Estamos actualizando Avit. Vuelve en unos minutos.',
    endsAt: '',
    allowAdmins: true,
  },

  /* ------------------------------------------------------------------ */
  updates: {
    forceUpdate: false,
    minimumVersion: '3.0.0',
    storeUrlAndroid: 'https://play.google.com/store/apps/details?id=com.avit.app',
    storeUrlIos: '',
    checkOnStart: true,
  },

  /* ------------------------------------------------------------------ */
  localization: {
    locale: 'es-VE',
    language: 'es',
    timezone: 'America/Caracas',
    dateFormat: 'DD/MM/YYYY',
    currency: 'USD',
    firstDayOfWeek: 1,
    countryCode: 'VE',
    phonePrefix: '+58',
    phoneMask: '0412 123 4567',
  },

  /* ------------------------------------------------------------------ */
  ui: {
    theme: 'dark',
    fontScale: 'normal',
    accentColor: '#C8F76C',
    splashDurationMs: 1200,
    onboardingVersion: 1,
    haptics: true,
    animations: true,
    mapOnHome: true,
    cardsPerScreen: 6,
    devMenu: false,
    showVersionInProfile: true,
  },

  /* ------------------------------------------------------------------ */
  analytics: {
    provider: 'none',
    trackScreenViews: false,
    trackEvents: false,
    sampleRate: 1,
  },

  /* ------------------------------------------------------------------ */
  debug: {
    verboseLogging: envBool(process.env.NEXT_PUBLIC_VERBOSE_LOGGING, false),
    showApiErrors: true,
    showNetworkInspector: false,
    bypassVerification: false,
    mockData: false,
  },

  /* ------------------------------------------------------------------ */
  vehicles: {
    types: [
      { id: 'economy', label: 'Económico', description: 'La opción más accesible', icon: 'car', enabled: true },
      { id: 'comfort', label: 'Confort', description: 'Más espacio y comodidad', icon: 'car', enabled: true },
      { id: 'premium', label: 'Premium', description: 'Vehículos de gama alta', icon: 'car', enabled: true },
    ],
    maxPassengers: 4,
    allowPets: false,
    allowLuggage: true,
    allowAirConditioning: true,
    requiredDocuments: ['Cédula de identidad', 'Licencia de conducir', 'Certificado médico', 'Documento del vehículo'],
  },

  /* ------------------------------------------------------------------ */
  legal: {
    termsVersion: '1.0',
    privacyVersion: '1.0',
    showTermsOnRegister: true,
    showPrivacyOnRegister: true,
    cookieConsent: false,
    dataRetentionDays: 365,
  },

  /* ------------------------------------------------------------------ */
  /* ÚNICO LUGAR PARA LAS API KEYS. Vacío = se lee de .env si existe.   */
  /* ------------------------------------------------------------------ */
  apiKeys: {
    googleMaps: env(process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY),
    googlePlaces: env(process.env.NEXT_PUBLIC_GOOGLE_PLACES_API_KEY),
    mapbox: env(process.env.NEXT_PUBLIC_MAPBOX_TOKEN),
    mapTiler: env(process.env.NEXT_PUBLIC_MAPTILER_KEY),
    stadia: env(process.env.NEXT_PUBLIC_STADIA_KEY),
    locationIq: env(process.env.NEXT_PUBLIC_LOCATIONIQ_KEY),
    openRouteService: env(process.env.NEXT_PUBLIC_ORS_KEY),
    osrm: env(process.env.NEXT_PUBLIC_OSRM_URL),
    nominatimUserAgent: env(process.env.NEXT_PUBLIC_NOMINATIM_USER_AGENT),
    onesignalAppId: env(process.env.NEXT_PUBLIC_ONESIGNAL_APP_ID),
    firebaseConfigJson: env(process.env.NEXT_PUBLIC_FIREBASE_CONFIG),
    googleAnalyticsId: env(process.env.NEXT_PUBLIC_GA_ID),
    mixpanelToken: env(process.env.NEXT_PUBLIC_MIXPANEL_TOKEN),
    amplitudeKey: env(process.env.NEXT_PUBLIC_AMPLITUDE_KEY),
    sentryDsn: env(process.env.NEXT_PUBLIC_SENTRY_DSN),
    stripePublishableKey: env(process.env.NEXT_PUBLIC_STRIPE_KEY),
    paypalClientId: env(process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID),
    mercadoPagoPublicKey: env(process.env.NEXT_PUBLIC_MERCADOPAGO_KEY),
    smsApiUrl: '',
    smsApiKey: '',
    emailApiKey: '',
    recaptchaSiteKey: env(process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY),
  },
}

/* ==========================================================================
 * 4. VALORES DERIVADOS (no editar: se calculan a partir de lo de arriba)
 * ========================================================================== */

export const emailLoginEnabled = appConfig.auth.login === 0

/** Proveedor de mapa realmente usado, resolviendo 'auto'. */
export function resolvedMapProvider(): Exclude<MapProvider, 'auto'> {
  const provider = appConfig.map.provider
  if (provider === 'auto') {
    return appConfig.apiKeys.googleMaps ? 'google' : 'leaflet'
  }
  return provider
}

/** Proveedor de geocodificación realmente usado, resolviendo 'auto'. */
export function resolvedGeocodingProvider(): Exclude<GeocodingProvider, 'auto'> {
  const provider = appConfig.map.geocoding
  if (provider !== 'auto') return provider
  if (appConfig.apiKeys.googlePlaces || appConfig.apiKeys.googleMaps) return 'google'
  if (appConfig.apiKeys.mapbox) return 'mapbox'
  if (appConfig.apiKeys.locationIq) return 'locationiq'
  return 'nominatim'
}

/** URL de teselas final según el proveedor de mapas. */
export function resolvedTileUrl(): string {
  if (appConfig.map.tileUrl) return appConfig.map.tileUrl
  if (appConfig.apiKeys.mapTiler) {
    return `https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}.png?key=${appConfig.apiKeys.mapTiler}`
  }
  return 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
}

/** Indica si una función opcional puede usarse con las claves actuales. */
export function featureReady(feature: keyof AppConfig['features']): boolean {
  return Boolean(appConfig.features[feature])
}

/**
 * ¿Se puede mostrar el código de verificación en pantalla?
 * Solo si la opción está activa Y el backend está devolviendo el código
 * (`exposeDevCodes`), que a su vez depende de que no haya proveedor de SMS
 * configurado (ver `EXPOSE_VERIFICATION_CODES` en backend/config/settings.py).
 */
export const showVerificationCode =
  appConfig.auth.showVerificationCodeWhenNoSmsProvider && appConfig.auth.exposeDevCodes

/** Comisión de la plataforma como fracción (0.25 = 25 %). */
export const platformCommissionRate = appConfig.pricing.commissionPercent / 100
