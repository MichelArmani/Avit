import hmac
import logging
import math
import re
import secrets
import threading
import time
from datetime import date, datetime, time as time_type
from decimal import Decimal
from functools import wraps

import requests
from flask import g, has_request_context, jsonify, request

from config import Config
from database import get_db

logger = logging.getLogger(__name__)

PASSWORD_HASH_PREFIXES = ('scrypt:', 'pbkdf2:', 'argon2')
PHONE_CLEAN_PATTERN = re.compile(r'[\s\-().]')


def normalize_phone(value):
    """Normaliza un teléfono al formato local del país configurado (COUNTRY_CODE)."""
    if not isinstance(value, str):
        return None
    digits = PHONE_CLEAN_PATTERN.sub('', value.strip())
    if digits.startswith('+'):
        digits = digits[1:]
    if not digits.isdigit():
        return None
    country = (Config.COUNTRY_CODE or '').lower()
    if country == 've':
        if digits.startswith('58') and len(digits) > 10:
            digits = digits[2:]
        if len(digits) == 11 and digits.startswith('0'):
            return digits
        if len(digits) == 10 and not digits.startswith('0'):
            return '0' + digits
        return None
    if 7 <= len(digits) <= 15:
        return digits
    return None


def phone_variants(value):
    if not isinstance(value, str):
        return []
    raw = value.strip()
    digits = PHONE_CLEAN_PATTERN.sub('', raw).lstrip('+')
    variants = []

    def add(candidate):
        if candidate and candidate not in variants:
            variants.append(candidate)

    add(raw)
    add(digits)
    normalized = normalize_phone(value)
    add(normalized)
    if normalized and normalized.startswith('0'):
        add(normalized[1:])
        add('+58' + normalized[1:])
        add('58' + normalized[1:])
    elif normalized:
        add('+' + normalized)
    return variants


class ApiError(Exception):
    def __init__(self, message, status_code=400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def to_jsonable(value):
    if isinstance(value, dict):
        return {str(key): to_jsonable(item) for key, item in value.items()}
    if isinstance(value, (list, tuple, set)):
        return [to_jsonable(item) for item in value]
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, datetime):
        return value.isoformat()
    if isinstance(value, date):
        return value.isoformat()
    if isinstance(value, time_type):
        return value.isoformat()
    if isinstance(value, bytes):
        return value.decode('utf-8', 'replace')
    return value


def success_json(data=None, status=200):
    return jsonify({'data': to_jsonable(data)}), status


def error_json(message, status=400, data=None, headers=None):
    payload = {'error': message}
    if data is not None:
        payload['data'] = to_jsonable(data)
    response = jsonify(payload)
    response.status_code = status
    if headers:
        for key, value in headers.items():
            response.headers[key] = value
    return response


def json_body(required=False):
    payload = request.get_json(silent=True)
    if payload is None:
        if required:
            raise ApiError('El cuerpo de la solicitud debe ser JSON válido', 400)
        return {}
    if not isinstance(payload, dict):
        raise ApiError('El cuerpo de la solicitud debe ser un objeto JSON', 400)
    return payload


def get_token_from_header(auth_header):
    if not isinstance(auth_header, str):
        return None
    value = auth_header.strip()
    if not value:
        return None
    parts = value.split(None, 1)
    if len(parts) == 2 and parts[0].lower() == 'bearer':
        value = parts[1].strip()
    return value or None


def token_timestamp(token):
    if not isinstance(token, str) or not token.startswith('avit_'):
        return None
    parts = token.split('_', 2)
    if len(parts) != 3:
        return None
    try:
        return int(parts[1])
    except (TypeError, ValueError):
        return None


def token_is_expired(token):
    timestamp = token_timestamp(token)
    if timestamp is None:
        return True
    return (time.time() - timestamp) > (Config.TOKEN_TTL_DAYS * 86400)


def generate_token():
    timestamp = int(time.time())
    random_part = secrets.token_urlsafe(36)
    return 'avit_' + str(timestamp) + '_' + random_part


def generate_verification_code():
    return str(secrets.randbelow(1000000)).zfill(6)


def generate_trip_id():
    return 'trip_' + secrets.token_hex(8)


def generate_referral_code():
    return 'AVIT' + secrets.token_hex(3).upper()


def password_is_hashed(value):
    return isinstance(value, str) and value.startswith(PASSWORD_HASH_PREFIXES)


def password_matches(stored, provided):
    if not isinstance(stored, str) or not isinstance(provided, str):
        return False
    if password_is_hashed(stored):
        from werkzeug.security import check_password_hash

        try:
            return check_password_hash(stored, provided)
        except ValueError:
            logger.exception('El hash de contraseña almacenado es inválido')
            return False
    return hmac.compare_digest(stored, provided)


def get_user_from_token(auth_header):
    token = get_token_from_header(auth_header)
    if not token or token_is_expired(token):
        return None
    db = None
    owns_connection = False
    if has_request_context():
        db = getattr(g, 'db', None)
    if db is None:
        try:
            db = get_db()
            owns_connection = True
        except Exception:
            logger.exception('No se pudo obtener una conexión para validar el token')
            return None
    cursor = None
    try:
        cursor = db.cursor()
        cursor.execute('SELECT * FROM users WHERE token = %s', (token,))
        return cursor.fetchone()
    except Exception:
        logger.exception('Error al obtener el usuario desde el token')
        return None
    finally:
        if cursor is not None:
            try:
                cursor.close()
            except Exception:
                logger.exception('Error cerrando el cursor de autenticación')
        if owns_connection:
            try:
                db.close()
            except Exception:
                logger.exception('Error cerrando la conexión de autenticación')


def require_auth(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        user = get_user_from_token(request.headers.get('Authorization'))
        if not user:
            return error_json('No autorizado', 401)
        g.user = user
        return view(*args, **kwargs)

    return wrapped


def calculate_distance(lat1, lng1, lat2, lng2):
    radius = 6371
    try:
        lat1, lng1, lat2, lng2 = map(float, [lat1, lng1, lat2, lng2])
        lat1, lng1, lat2, lng2 = map(math.radians, [lat1, lng1, lat2, lng2])
        dlat = lat2 - lat1
        dlng = lng2 - lng1
        a = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlng / 2) ** 2
        c = 2 * math.asin(math.sqrt(a))
        return radius * c
    except (TypeError, ValueError):
        logger.warning('No se pudo calcular la distancia entre las coordenadas recibidas')
        return 0


def mask_phone(value):
    if not isinstance(value, str):
        return '***'
    digits = ''.join(character for character in value if character.isdigit())
    if len(digits) < 4:
        return '***'
    return '***' + digits[-4:]


def send_verification_code(phone_number, code):
    try:
        if Config.SMS_API_URL and Config.SMS_API_KEY:
            message = Config.SMS_MESSAGE_TEMPLATE.replace('{code}', code)
            payload = {
                'to': phone_number,
                'message': message,
                'sender': Config.SMS_SENDER,
                'from': Config.SMS_FROM or Config.SMS_SENDER,
            }
            headers = {
                'Authorization': 'Bearer ' + Config.SMS_API_KEY,
                'Content-Type': 'application/json',
            }
            response = requests.post(
                Config.SMS_API_URL,
                json=payload,
                headers=headers,
                timeout=Config.SMS_TIMEOUT_SECONDS,
            )
            response.raise_for_status()
            logger.info('Código de verificación enviado a %s', mask_phone(phone_number))
            return True
        logger.info(
            'No hay proveedor SMS configurado, código de verificación generado para %s',
            mask_phone(phone_number),
        )
        if Config.EXPOSE_VERIFICATION_CODES:
            logger.info('Código de verificación para %s: %s', mask_phone(phone_number), code)
        return False
    except Exception:
        logger.exception('No se pudo enviar el código de verificación a %s', mask_phone(phone_number))
        return False


class RateLimiter:
    def __init__(self, max_requests, window_seconds):
        self.max_requests = max(1, int(max_requests))
        self.window_seconds = max(1, int(window_seconds))
        self._lock = threading.Lock()
        self._entries = {}
        self._checks = 0

    def allow(self, key):
        now = time.monotonic()
        with self._lock:
            self._checks += 1
            if self._checks % 500 == 0:
                self._purge(now)
            entry = self._entries.get(key)
            if entry is None or now >= entry[1]:
                self._entries[key] = [1, now + self.window_seconds]
                return True, 0
            if entry[0] >= self.max_requests:
                return False, max(1, int(entry[1] - now) + 1)
            entry[0] += 1
            return True, 0

    def _purge(self, now):
        expired = [key for key, entry in self._entries.items() if now >= entry[1]]
        for key in expired:
            self._entries.pop(key, None)


def client_ip():
    if Config.TRUST_PROXY:
        forwarded = request.headers.get('X-Forwarded-For', '')
        if forwarded:
            candidate = forwarded.split(',')[0].strip()
            if candidate:
                return candidate
    return request.remote_addr or 'desconocida'

def create_notification(cursor, user_id, title, message, notification_type=None, related_id=None):
    if not user_id:
        return
    try:
        cursor.execute(
            "INSERT INTO notifications (user_id, title, message, notification_type, related_id) "
            "VALUES (%s, %s, %s, %s, %s)",
            (user_id, title, message, notification_type, related_id),
        )
    except Exception:
        logger.exception('No se pudo crear la notificación para el usuario %s', user_id)
