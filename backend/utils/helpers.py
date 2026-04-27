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