import os

try:
    from dotenv import load_dotenv
except ImportError:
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
    APP_VERSION = _env('APP_VERSION', '1.0.0')
    SECRET_KEY = os.environ.get('SECRET_KEY') or os.environ.get('JWT_SECRET') or ''
    PORT = _env_int('PORT', 3001)
    LOG_LEVEL = _env('LOG_LEVEL', 'INFO').upper()
    TRUST_PROXY = _env_bool('TRUST_PROXY', False)
    MAX_CONTENT_LENGTH = _env_int('MAX_CONTENT_LENGTH', 8 * 1024 * 1024)
    CORS_ORIGINS = _env_list(
        'CORS_ORIGINS',
        'https://localhost,capacitor://localhost,http://localhost:3000',
    )

    MYSQL_HOST = _env('MYSQL_HOST', '127.0.0.1')
    MYSQL_PORT = _env_int('MYSQL_PORT', 3306)
    MYSQL_USER = _env('MYSQL_USER', 'avit')
    MYSQL_PASSWORD = os.environ.get('MYSQL_PASSWORD') or ''
    MYSQL_DB = _env('MYSQL_DB', 'avit')
    MYSQL_SSL = _env_bool('MYSQL_SSL', False)
    MYSQL_POOL_SIZE = _env_int('MYSQL_POOL_SIZE', 20)
    MYSQL_POOL_RECYCLE = _env_int('MYSQL_POOL_RECYCLE', 700)
    MYSQL_CONNECT_TIMEOUT = _env_int('MYSQL_CONNECT_TIMEOUT', 10)
    MYSQL_READ_TIMEOUT = _env_int('MYSQL_READ_TIMEOUT', 30)
    MYSQL_WRITE_TIMEOUT = _env_int('MYSQL_WRITE_TIMEOUT', 30)

    TOKEN_TTL_DAYS = _env_int('TOKEN_TTL_DAYS', 30)
    VERIFICATION_CODE_TTL_MINUTES = _env_int('VERIFICATION_CODE_TTL_MINUTES', 10)
    VERIFICATION_MARKER_TTL_MINUTES = 30
    VERIFICATION_MAX_ATTEMPTS = 5
    RESEND_THROTTLE_SECONDS = 60

    RATE_LIMIT_WINDOW_SECONDS = _env_int('RATE_LIMIT_WINDOW_SECONDS', 60)
    AUTH_RATE_LIMIT = _env_int('AUTH_RATE_LIMIT', 30)
    GEO_RATE_LIMIT = _env_int('GEO_RATE_LIMIT', 30)

    ROUTING_TIMEOUT_SECONDS = _env_int('ROUTING_TIMEOUT_SECONDS', 8)
    ROUTE_CACHE_TTL_SECONDS = _env_int('ROUTE_CACHE_TTL_SECONDS', 300)
    ROUTE_CACHE_MAX_ENTRIES = _env_int('ROUTE_CACHE_MAX_ENTRIES', 500)
    OSRM_BASE_URL = _env(
        'OSRM_BASE_URL',
        'https://router.project-osrm.org/route/v1/driving',
    ).rstrip('/')

    NOMINATIM_USER_AGENT = _env('NOMINATIM_USER_AGENT', '')
    NOMINATIM_BASE_URL = _env(
        'NOMINATIM_BASE_URL',
        'https://nominatim.openstreetmap.org',
    ).rstrip('/')
    GEO_TIMEOUT_SECONDS = _env_int('GEO_TIMEOUT_SECONDS', 8)
    GEO_CACHE_TTL_SECONDS = _env_int('GEO_CACHE_TTL_SECONDS', 600)
    GEO_CACHE_MAX_ENTRIES = _env_int('GEO_CACHE_MAX_ENTRIES', 500)
    GEO_MIN_INTERVAL_SECONDS = 1.0

    SMS_API_URL = _env('SMS_API_URL', '')
    SMS_API_KEY = _env('SMS_API_KEY', '')
    SMS_SENDER = _env('SMS_SENDER', 'Avit')
    EXPOSE_VERIFICATION_CODES = _env_bool(
        'EXPOSE_VERIFICATION_CODES',
        not (bool(SMS_API_URL) and bool(SMS_API_KEY)),
    )
    MYSQL_SSL_CA = _env('MYSQL_SSL_CA', '')

    @classmethod
    def validate(cls):
        if not cls.SECRET_KEY:
            raise RuntimeError('Falta la variable de entorno SECRET_KEY')
        if not cls.MYSQL_PASSWORD:
            pass
