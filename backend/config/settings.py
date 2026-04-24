"""
============================================================================
 AVIT API · CONFIGURACIÓN CENTRAL DEL BACKEND (Flask)
============================================================================

 Este es EL archivo de configuración del backend. Todo lo ajustable del
 servidor se cambia aquí; no hace falta tocar rutas ni helpers.

 Orden de precedencia de cada valor:
   1. Variable de entorno (archivo `backend/.env`)  ← gana siempre
   2. Valor por defecto de este archivo

 Las API keys y secretos NO se escriben aquí: van en `backend/.env`
 (ver `backend/.env.example`). Así nunca se suben al repositorio.
 Para cambiar el proveedor de mapas del frontend, edita
 `config/app.config.ts` (variable NEXT_PUBLIC_MAP_PROVIDER).
============================================================================
"""

import os

try:
    from dotenv import load_dotenv
except ImportError:  # pragma: no cover
    load_dotenv = None

if load_dotenv is not None:
    load_dotenv()



def _env(name, default=''):
    value = os.environ.get(name)
    if value is None:
        return default
    value = value.strip()
    return value if value else default


def _env_int(name, default):
    try:
        return int(os.environ.get(name, default))
    except (TypeError, ValueError):
        return default


def _env_float(name, default):
    try:
        return float(os.environ.get(name, default))
    except (TypeError, ValueError):
        return default


def _env_bool(name, default=False):
    value = os.environ.get(name)
    if value is None:
        return default
    return value.strip().lower() in ('1', 'true', 'yes', 'on')


def _env_list(name, default):
    raw = _env(name, '')
    if not raw:
        raw = default
    return [item.strip() for item in raw.split(',') if item.strip()]


class Config:
    APP_VERSION = _env('APP_VERSION', '3.0.0')
    ENVIRONMENT = _env('ENVIRONMENT', 'development').lower()
    IS_PRODUCTION = ENVIRONMENT == 'production'
    SECRET_KEY = os.environ.get('SECRET_KEY') or os.environ.get('JWT_SECRET') or ''
    PORT = _env_int('PORT', 3001)
    LOG_LEVEL = _env('LOG_LEVEL', 'INFO').upper()
    TRUST_PROXY = _env_bool('TRUST_PROXY', False)
    MAX_CONTENT_LENGTH = _env_int('MAX_CONTENT_LENGTH', 8 * 1024 * 1024)
    CORS_ORIGINS = _env_list(
        'CORS_ORIGINS',
        'https://localhost,capacitor://localhost,http://localhost:3000',
    )
    REQUEST_ID_HEADER = 'X-Request-ID'

    MYSQL_HOST = _env('MYSQL_HOST', '127.0.0.1')
    MYSQL_PORT = _env_int('MYSQL_PORT', 3306)
    MYSQL_USER = _env('MYSQL_USER', 'avit')
    MYSQL_PASSWORD = os.environ.get('MYSQL_PASSWORD') or ''
    MYSQL_DB = _env('MYSQL_DB', 'avit')
    MYSQL_SSL = _env_bool('MYSQL_SSL', False)
    MYSQL_SSL_CA = _env('MYSQL_SSL_CA', '')
    MYSQL_POOL_SIZE = _env_int('MYSQL_POOL_SIZE', 20)
    MYSQL_POOL_RECYCLE = _env_int('MYSQL_POOL_RECYCLE', 700)
    MYSQL_CONNECT_TIMEOUT = _env_int('MYSQL_CONNECT_TIMEOUT', 10)
    MYSQL_READ_TIMEOUT = _env_int('MYSQL_READ_TIMEOUT', 30)
    MYSQL_WRITE_TIMEOUT = _env_int('MYSQL_WRITE_TIMEOUT', 30)

    LOGIN_METHOD = _env_int('LOGIN_METHOD', 1)          # 0 = correo · 1 = teléfono
    ALLOW_EMAIL_LOGIN = _env_bool('ALLOW_EMAIL_LOGIN', LOGIN_METHOD == 0)
    ALLOW_PHONE_LOGIN = _env_bool('ALLOW_PHONE_LOGIN', LOGIN_METHOD == 1)
    ALLOW_PASSWORD_LOGIN = _env_bool('ALLOW_PASSWORD_LOGIN', True)
    REQUIRE_VERIFICATION_ON_LOGIN = _env_bool('REQUIRE_VERIFICATION_ON_LOGIN', True)
    TOKEN_TTL_DAYS = _env_int('TOKEN_TTL_DAYS', 30)
    PASSWORD_MIN_LENGTH = _env_int('PASSWORD_MIN_LENGTH', 6)
    PASSWORD_MAX_LENGTH = _env_int('PASSWORD_MAX_LENGTH', 128)
    PASSWORD_REQUIRE_UPPERCASE = _env_bool('PASSWORD_REQUIRE_UPPERCASE', False)
    PASSWORD_REQUIRE_LOWERCASE = _env_bool('PASSWORD_REQUIRE_LOWERCASE', False)
    PASSWORD_REQUIRE_DIGIT = _env_bool('PASSWORD_REQUIRE_DIGIT', False)
    PASSWORD_REQUIRE_SYMBOL = _env_bool('PASSWORD_REQUIRE_SYMBOL', False)
    HASH_METHOD = _env('HASH_METHOD', 'scrypt')
    ALLOW_PLAINTEXT_LEGACY = _env_bool('ALLOW_PLAINTEXT_LEGACY', False)
    VERIFICATION_CODE_TTL_MINUTES = _env_int('VERIFICATION_CODE_TTL_MINUTES', 10)
    VERIFICATION_MARKER_TTL_MINUTES = _env_int('VERIFICATION_MARKER_TTL_MINUTES', 30)
    VERIFICATION_MAX_ATTEMPTS = _env_int('VERIFICATION_MAX_ATTEMPTS', 5)
    RESEND_THROTTLE_SECONDS = _env_int('RESEND_THROTTLE_SECONDS', 60)
    HAS_SMS_PROVIDER = bool(_env('SMS_API_URL', '') and _env('SMS_API_KEY', ''))
    HAS_EMAIL_PROVIDER = _env('EMAIL_PROVIDER', 'none').lower() not in ('', 'none')
    SHOW_VERIFICATION_CODE_WHEN_NO_SMS = _env_bool('SHOW_VERIFICATION_CODE_WHEN_NO_SMS', True)
    EXPOSE_VERIFICATION_CODES = (
        _env_bool('EXPOSE_VERIFICATION_CODES', True)
        and SHOW_VERIFICATION_CODE_WHEN_NO_SMS
        and not HAS_SMS_PROVIDER
        and not HAS_EMAIL_PROVIDER
    )
    SHOW_DEV_CODES_IN_UI = _env_bool('SHOW_DEV_CODES_IN_UI', EXPOSE_VERIFICATION_CODES)

    RATE_LIMIT_WINDOW_SECONDS = _env_int('RATE_LIMIT_WINDOW_SECONDS', 60)
    AUTH_RATE_LIMIT = _env_int('AUTH_RATE_LIMIT', 30)
    GEO_RATE_LIMIT = _env_int('GEO_RATE_LIMIT', 30)
    TRIPS_RATE_LIMIT = _env_int('TRIPS_RATE_LIMIT', 120)

    ROUTING_PROVIDER = _env('ROUTING_PROVIDER', 'osrm').lower()
    ROUTING_TIMEOUT_SECONDS = _env_int('ROUTING_TIMEOUT_SECONDS', 8)
    ROUTE_CACHE_TTL_SECONDS = _env_int('ROUTE_CACHE_TTL_SECONDS', 300)
    ROUTE_CACHE_MAX_ENTRIES = _env_int('ROUTE_CACHE_MAX_ENTRIES', 500)
    OSRM_BASE_URL = _env('OSRM_BASE_URL', 'https://router.project-osrm.org/route/v1/driving').rstrip('/')
    GOOGLE_ROUTES_URL = _env('GOOGLE_ROUTES_URL', 'https://routes.googleapis.com/directions/v2:computeRoutes')
    GOOGLE_MAPS_API_KEY = _env('GOOGLE_MAPS_API_KEY', '')
    MAPBOX_TOKEN = _env('MAPBOX_TOKEN', '')
    AVERAGE_SPEED_KMH = _env_int('AVERAGE_SPEED_KMH', 30)
    COUNTRY_CODE = _env('COUNTRY_CODE', 've')
    LANGUAGE = _env('LANGUAGE', 'es')

    GEOCODING_PROVIDER = _env('GEOCODING_PROVIDER', 'nominatim').lower()
    NOMINATIM_USER_AGENT = _env('NOMINATIM_USER_AGENT', '')
    NOMINATIM_BASE_URL = _env('NOMINATIM_BASE_URL', 'https://nominatim.openstreetmap.org').rstrip('/')
    LOCATIONIQ_BASE_URL = _env('LOCATIONIQ_BASE_URL', 'https://us1.locationiq.com/v1').rstrip('/')
    LOCATIONIQ_KEY = _env('LOCATIONIQ_KEY', '')
    GOOGLE_GEOCODING_URL = _env('GOOGLE_GEOCODING_URL', 'https://maps.googleapis.com/maps/api/geocode/json')
    GEO_TIMEOUT_SECONDS = _env_int('GEO_TIMEOUT_SECONDS', 8)
    GEO_CACHE_TTL_SECONDS = _env_int('GEO_CACHE_TTL_SECONDS', 600)
    GEO_CACHE_MAX_ENTRIES = _env_int('GEO_CACHE_MAX_ENTRIES', 500)
    GEO_MIN_INTERVAL_SECONDS = _env_float('GEO_MIN_INTERVAL_SECONDS', 1.0)
    GEO_RESULT_LIMIT = _env_int('GEO_RESULT_LIMIT', 10)
    GEO_DEFAULT_LAT = _env_float('GEO_DEFAULT_LAT', 10.4806)
    GEO_DEFAULT_LNG = _env_float('GEO_DEFAULT_LNG', -66.9036)

    CURRENCY = _env('CURRENCY', 'USD')
    COMMISSION_PERCENT = _env_float('COMMISSION_PERCENT', 25.0)
    SURGE_ENABLED = _env_bool('SURGE_ENABLED', False)
    MAX_SURGE_MULTIPLIER = _env_float('MAX_SURGE_MULTIPLIER', 2.0)
    PRICE_ROUND_DECIMALS = _env_int('PRICE_ROUND_DECIMALS', 2)
    PRICE_ECONOMY_BASE = _env_float('PRICE_ECONOMY_BASE', 1.50)
    PRICE_ECONOMY_KM = _env_float('PRICE_ECONOMY_KM', 0.25)
    PRICE_ECONOMY_MIN_RATE = _env_float('PRICE_ECONOMY_MIN_RATE', 0.10)
    PRICE_ECONOMY_MIN = _env_float('PRICE_ECONOMY_MIN', 2.50)
    PRICE_COMFORT_BASE = _env_float('PRICE_COMFORT_BASE', 2.50)
    PRICE_COMFORT_KM = _env_float('PRICE_COMFORT_KM', 0.35)
    PRICE_COMFORT_MIN_RATE = _env_float('PRICE_COMFORT_MIN_RATE', 0.15)
    PRICE_COMFORT_MIN = _env_float('PRICE_COMFORT_MIN', 4.00)
    PRICE_PREMIUM_BASE = _env_float('PRICE_PREMIUM_BASE', 4.00)
    PRICE_PREMIUM_KM = _env_float('PRICE_PREMIUM_KM', 0.55)
    PRICE_PREMIUM_MIN_RATE = _env_float('PRICE_PREMIUM_MIN_RATE', 0.22)
    PRICE_PREMIUM_MIN = _env_float('PRICE_PREMIUM_MIN', 7.00)

    VALID_VEHICLE_TYPES = _env_list('VALID_VEHICLE_TYPES', 'economy,comfort,premium')
    VALID_PAYMENT_METHODS = _env_list('VALID_PAYMENT_METHODS', 'cash,card,wallet')
    ALLOW_SCHEDULED_TRIPS = _env_bool('ALLOW_SCHEDULED_TRIPS', False)
    ALLOW_CANCELLATION = _env_bool('ALLOW_CANCELLATION', True)
    ALLOW_PASSENGER_RATING = _env_bool('ALLOW_PASSENGER_RATING', True)
    ALLOW_DRIVER_RATING = _env_bool('ALLOW_DRIVER_RATING', True)
    REQUIRE_PAYMENT_CONFIRMATION = _env_bool('REQUIRE_PAYMENT_CONFIRMATION', True)
    SEARCH_RADIUS_KM = _env_float('SEARCH_RADIUS_KM', 5.0)
    MAX_FAVORITE_PLACES = _env_int('MAX_FAVORITE_PLACES', 20)
    TRIP_ID_PREFIX = _env('TRIP_ID_PREFIX', 'trip_')

    WALLET_ENABLED = _env_bool('WALLET_ENABLED', True)
    WITHDRAWALS_ENABLED = _env_bool('WITHDRAWALS_ENABLED', False)
    MINIMUM_WITHDRAWAL = _env_float('MINIMUM_WITHDRAWAL', 10.0)
    PAGOMOVIL_ENABLED = _env_bool('PAGOMOVIL_ENABLED', True)
    VALID_BANKS = _env_list(
        'VALID_BANKS',
        'Banco de Venezuela,Banesco,Mercantil,Provincial,Banco Nacional de Crédito,'
        'Banco del Tesoro,Banco Exterior,Banco Caroní,Banco Plaza,Banco Activo,'
        'Banco Bicentenario,Banco de la Fuerza Armada,Banco Sofitasa,Banco del Sur',
    )

    SMS_PROVIDER = _env('SMS_PROVIDER', 'generic').lower()
    SMS_API_URL = _env('SMS_API_URL', '')
    SMS_API_KEY = _env('SMS_API_KEY', '')
    SMS_API_SECRET = _env('SMS_API_SECRET', '')
    SMS_ACCOUNT_SID = _env('SMS_ACCOUNT_SID', '')
    SMS_FROM = _env('SMS_FROM', '')
    SMS_SENDER = _env('SMS_SENDER', 'Avit')
    SMS_TIMEOUT_SECONDS = _env_int('SMS_TIMEOUT_SECONDS', 8)
    SMS_MESSAGE_TEMPLATE = _env('SMS_MESSAGE_TEMPLATE', 'Tu código de verificación de Avit es {code}')

    EMAIL_PROVIDER = _env('EMAIL_PROVIDER', 'none').lower()
    EMAIL_HOST = _env('EMAIL_HOST', '')
    EMAIL_PORT = _env_int('EMAIL_PORT', 587)
    EMAIL_USER = _env('EMAIL_USER', '')
    EMAIL_PASSWORD = _env('EMAIL_PASSWORD', '')
    EMAIL_USE_TLS = _env_bool('EMAIL_USE_TLS', True)
    EMAIL_FROM = _env('EMAIL_FROM', 'no-reply@avit.app')
    EMAIL_API_KEY = _env('EMAIL_API_KEY', '')
    EMAIL_TIMEOUT_SECONDS = _env_int('EMAIL_TIMEOUT_SECONDS', 8)

    PUSH_PROVIDER = _env('PUSH_PROVIDER', 'none').lower()
    FCM_SERVER_KEY = _env('FCM_SERVER_KEY', '')
    ONESIGNAL_APP_ID = _env('ONESIGNAL_APP_ID', '')
    ONESIGNAL_REST_KEY = _env('ONESIGNAL_REST_KEY', '')

    SENTRY_DSN = _env('SENTRY_DSN', '')
    METRICS_ENABLED = _env_bool('METRICS_ENABLED', False)
    HEALTH_DETAILED = _env_bool('HEALTH_DETAILED', False)

    @classmethod
    def validate(cls):
        if not cls.SECRET_KEY:
            raise RuntimeError('Falta la variable de entorno SECRET_KEY')
        if cls.IS_PRODUCTION and not cls.MYSQL_PASSWORD:
            raise RuntimeError('Falta la variable de entorno MYSQL_PASSWORD (obligatoria en producción)')
        if cls.EXPOSE_VERIFICATION_CODES:
            import logging

            logging.getLogger(__name__).warning(
                'Modo sin proveedor de SMS: los códigos de verificación se devuelven '
                'en la API y la app los muestra en pantalla. Configura SMS_API_URL y '
                'SMS_API_KEY para desactivarlo.'
            )
        if cls.GEOCODING_PROVIDER == 'nominatim' and not cls.NOMINATIM_USER_AGENT:
            raise RuntimeError(
                'Falta NOMINATIM_USER_AGENT: Nominatim exige un User-Agent identificable '
                '(por ejemplo "Avit/3.0 (+https://avit.app)")'
            )
        if cls.LOGIN_METHOD == 0 and cls.EMAIL_PROVIDER == 'none':
            raise RuntimeError(
                'El inicio de sesión por correo necesita un proveedor de correo configurado '
                '(EMAIL_PROVIDER + credenciales)'
            )
