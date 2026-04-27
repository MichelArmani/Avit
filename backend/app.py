import logging
import time
import uuid

from flask import Flask, g, jsonify, request
from flask_cors import CORS
from werkzeug.exceptions import HTTPException

from config import Config
from database import close_db, get_db, init_pool, mark_request_rollback, ping_database
from utils.helpers import ApiError, RateLimiter, client_ip, error_json

HTTP_MESSAGES = {
    400: 'Solicitud inválida',
    401: 'No autorizado',
    403: 'Acceso denegado',
    404: 'Recurso no encontrado',
    405: 'Método no permitido',
    409: 'La solicitud entra en conflicto con el estado actual',
    413: 'El contenido enviado es demasiado grande',
    415: 'Formato de contenido no soportado',
    429: 'Demasiadas solicitudes. Intente nuevamente más tarde.',
    500: 'Error interno del servidor',
}


class RequestIdFilter(logging.Filter):
    def filter(self, record):
        try:
            record.request_id = g.request_id
        except RuntimeError:
            record.request_id = '-'
        return True


def configure_logging():
    level = getattr(logging, Config.LOG_LEVEL, logging.INFO)
    root = logging.getLogger()
    if not getattr(root, '_avit_configured', False):
        handler = logging.StreamHandler()
        handler.setFormatter(
            logging.Formatter(
                '%(asctime)s %(levelname)s [%(request_id)s] %(name)s: %(message)s'
            )
        )
        handler.addFilter(RequestIdFilter())
        root.addHandler(handler)
        root._avit_configured = True
    root.setLevel(level)
    logging.getLogger('werkzeug').setLevel(max(level, logging.WARNING))


def create_app():
    Config.validate()
    configure_logging()
    logger = logging.getLogger(__name__)

    app = Flask(__name__)
    app.config.update(
        SECRET_KEY=Config.SECRET_KEY,
        MAX_CONTENT_LENGTH=Config.MAX_CONTENT_LENGTH,
        PROPAGATE_EXCEPTIONS=False,
        JSON_SORT_KEYS=False,
    )
    app.json.sort_keys = False

    CORS(
        app,
        resources={
            r"/*": {
                "origins": Config.CORS_ORIGINS,
                "methods": ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
                "allow_headers": ["Content-Type", "Authorization", "X-Request-ID"],
                "expose_headers": ["X-Request-ID"],
                "max_age": 600,
            }
        },
    )

    app.extensions['auth_rate_limiter'] = RateLimiter(
        Config.AUTH_RATE_LIMIT,
        Config.RATE_LIMIT_WINDOW_SECONDS,
    )
    app.extensions['geo_rate_limiter'] = RateLimiter(
        Config.GEO_RATE_LIMIT,
        Config.RATE_LIMIT_WINDOW_SECONDS,
    )
    app.extensions['trips_rate_limiter'] = RateLimiter(
        Config.TRIPS_RATE_LIMIT,
        Config.RATE_LIMIT_WINDOW_SECONDS,
    )

    from routes.auth_routes import auth_bp
    from routes.driver_routes import driver_bp
    from routes.geo import geo_bp
    from routes.notifications import notifications_bp
    from routes.passenger_routes import passenger_bp
    from routes.trip_routes import trips_bp
    from routes.wallet import wallet_bp

    app.register_blueprint(auth_bp, url_prefix='/auth')
    app.register_blueprint(passenger_bp, url_prefix='/passenger')
    app.register_blueprint(driver_bp, url_prefix='/driver')
    app.register_blueprint(trips_bp, url_prefix='/trips')
    app.register_blueprint(notifications_bp, url_prefix='/notifications')
    app.register_blueprint(wallet_bp, url_prefix='/wallet')
    app.register_blueprint(geo_bp, url_prefix='/geo')

    @app.before_request
    def before_request():
        g.request_id = request.headers.get('X-Request-ID') or uuid.uuid4().hex
        g.start_time = time.perf_counter()
        g.db_rollback = False
        if request.method == 'OPTIONS':
            return None
        limiter = None
        if request.path.startswith('/auth'):
            limiter = app.extensions['auth_rate_limiter']
        elif request.path.startswith('/geo'):
            limiter = app.extensions['geo_rate_limiter']
        elif request.path.startswith('/trips') or request.path.startswith('/driver'):
            limiter = app.extensions['trips_rate_limiter']
        if limiter is not None:
            allowed, retry_after = limiter.allow(client_ip())
            if not allowed:
                logger.warning('Límite de solicitudes excedido en %s', request.path)
                return error_json(
                    'Demasiadas solicitudes. Intente nuevamente más tarde.',
                    429,
                    headers={'Retry-After': str(retry_after)},
                )
        try:
            g.db = get_db()
        except Exception:
            logger.exception('No se pudo conectar a MySQL')
            g.db = None
            if request.path == '/health':
                return None
            return error_json('Servicio temporalmente no disponible', 503)
        return None

    @app.after_request
    def after_request(response):
        response.headers['X-Content-Type-Options'] = 'nosniff'
        response.headers['X-Frame-Options'] = 'DENY'
        response.headers['Referrer-Policy'] = 'no-referrer'
        response.headers['Cache-Control'] = 'no-store'
        response.headers['X-Request-ID'] = getattr(g, 'request_id', '-')
        duration_ms = round((time.perf_counter() - g.start_time) * 1000, 2)
        logger.info(
            'method=%s path=%s status=%s duration_ms=%s ip=%s',
            request.method,
            request.path,
            response.status_code,
            duration_ms,
            client_ip(),
        )
        return response

    @app.teardown_appcontext
    def teardown_db(exception=None):
        close_db(exception)

    @app.errorhandler(ApiError)
    def handle_api_error(error):
        mark_request_rollback()
        return error_json(error.message, error.status_code)

    @app.errorhandler(HTTPException)
    def handle_http_exception(error):
        mark_request_rollback()
        status = error.code or 500
        if status >= 500:
            logger.error('Error HTTP %s en %s', status, request.path)
        return error_json(HTTP_MESSAGES.get(status, 'Error en la solicitud'), status)

    @app.errorhandler(Exception)
    def handle_unexpected_error(error):
        mark_request_rollback()
        logger.exception('Error no controlado en %s', request.path)
        return error_json('Error interno del servidor', 500)

    @app.route('/health', methods=['GET'])
    def health():
        db = getattr(g, 'db', None)
        if db is None or not ping_database(db):
            return error_json('Base de datos no disponible', 503)
        payload = {'status': 'ok', 'version': Config.APP_VERSION}
        if Config.HEALTH_DETAILED:
            payload['environment'] = Config.ENVIRONMENT
            payload['login_method'] = Config.LOGIN_METHOD
            payload['geocoding'] = Config.GEOCODING_PROVIDER
            payload['routing'] = Config.ROUTING_PROVIDER
            payload['sms'] = Config.SMS_PROVIDER
        return jsonify(payload), 200