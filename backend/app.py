import logging

from flask import Flask, g, jsonify, request
from flask_cors import CORS
from werkzeug.exceptions import HTTPException

from config import Config
from database import close_db, get_db, init_pool, ping_database
from utils.helpers import ApiError, error_json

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


def create_app():
    Config.validate()
    logging.basicConfig(level=getattr(logging, Config.LOG_LEVEL, logging.INFO))

    app = Flask(__name__)
    app.config.update(
        SECRET_KEY=Config.SECRET_KEY,
        MAX_CONTENT_LENGTH=Config.MAX_CONTENT_LENGTH,
        PROPAGATE_EXCEPTIONS=False,
        JSON_SORT_KEYS=False,
    )
    CORS(app, resources={r"/*": {"origins": Config.CORS_ORIGINS}})

    @app.before_request
    def before_request():
        if request.method == 'OPTIONS':
            return None
        g.db = get_db()
        return None

    @app.after_request
    def after_request(response):
        response.headers['X-Content-Type-Options'] = 'nosniff'
        response.headers['X-Frame-Options'] = 'DENY'
        response.headers['Cache-Control'] = 'no-store'
        return response

    @app.teardown_appcontext
    def teardown_db(exception=None):
        close_db(exception)

    @app.errorhandler(ApiError)
    def handle_api_error(error):
        return error_json(error.message, error.status_code)

    @app.errorhandler(HTTPException)
    def handle_http_exception(error):
        status = error.code or 500
        return error_json(HTTP_MESSAGES.get(status, 'Error en la solicitud'), status)

    @app.errorhandler(Exception)
    def handle_unexpected_error(error):
        logging.getLogger(__name__).exception('Error no controlado en %s', request.path)
        return error_json('Error interno del servidor', 500)

    @app.route('/health', methods=['GET'])
    def health():
        db = getattr(g, 'db', None)
        if db is None or not ping_database(db):
            return error_json('Base de datos no disponible', 503)
        return jsonify({'status': 'ok', 'version': Config.APP_VERSION}), 200

    init_pool()
    return app


app = create_app()


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=Config.PORT, debug=False)
