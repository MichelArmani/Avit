import logging
import threading
import time

import pymysql
from flask import Blueprint, g
from werkzeug.security import generate_password_hash

from config import Config
from utils.helpers import (
    ApiError,
    error_json,
    generate_referral_code,
    generate_token,
    generate_verification_code,
    json_body,
    mask_phone,
    normalize_phone,
    password_is_hashed,
    password_matches,
    phone_variants,
    require_auth,
    send_verification_code,
    success_json,
    token_is_expired,
)
from utils.validators import (
    validate_code,
    validate_email,
    validate_full_name,
    validate_password,
)

logger = logging.getLogger(__name__)

auth_bp = Blueprint('auth', __name__)

_attempt_lock = threading.Lock()
_attempts = {}


def _attempt_entry(phone_number):
    now = time.monotonic()
    entry = _attempts.get(phone_number)
    if entry is not None and now >= entry[1]:
        _attempts.pop(phone_number, None)
        return None
    return entry


def _is_blocked(phone_number):
    with _attempt_lock:
        entry = _attempt_entry(phone_number)
        return entry is not None and entry[0] >= Config.VERIFICATION_MAX_ATTEMPTS


def _register_failure(phone_number):
    now = time.monotonic()
    with _attempt_lock:
        entry = _attempt_entry(phone_number)
        if entry is None:
            _attempts[phone_number] = [1, now + (Config.VERIFICATION_CODE_TTL_MINUTES * 60)]
            return 1
        entry[0] += 1
        return entry[0]


def _clear_attempts(phone_number):
    with _attempt_lock:
        _attempts.pop(phone_number, None)


def _is_email(value):
    return isinstance(value, str) and '@' in value and '.' in value.split('@')[-1]


def _identifier(data):
    """Devuelve (kind, value) con kind en {'phone', 'email'} o (None, None)."""
    raw = data.get('identifier')
    if isinstance(raw, str) and raw.strip():
        if _is_email(raw.strip()):
            return 'email', raw.strip().lower()
        phone = normalize_phone(raw)
        if phone:
            return 'phone', phone
        return None, None
    email = data.get('email')
    if isinstance(email, str) and email.strip() and _is_email(email.strip()):
        return 'email', email.strip().lower()
    phone = normalize_phone(data.get('phone_number'))
    if phone:
        return 'phone', phone
    return None, None


def _login_identifier(data):
    """Acepta 'identifier', 'email' o 'phone_number' según el método configurado."""
    kind, value = _identifier(data)
    if kind is None:
        return None, None
    if kind == 'email' and not (Config.ALLOW_EMAIL_LOGIN or Config.LOGIN_METHOD == 0):
        return None, None
    if kind == 'phone' and not (Config.ALLOW_PHONE_LOGIN or Config.LOGIN_METHOD == 1):
        return None, None
    return kind, value


def _find_user(cursor, kind, value):
    if kind == 'email':
        cursor.execute('SELECT * FROM users WHERE LOWER(email) = %s LIMIT 1', (value,))
        return cursor.fetchone()
    return _find_user_by_phone(cursor, value)


def _user_identifier_column(kind):
    return 'email' if kind == 'email' else 'phone_number'


def _placeholders(values):
    return ','.join(['%s'] * len(values))


def _find_user_by_phone(cursor, phone_number):
    variants = phone_variants(phone_number)
    if not variants:
        return None
    cursor.execute(
        'SELECT * FROM users WHERE phone_number IN (' + _placeholders(variants) + ') LIMIT 1',
        tuple(variants),
    )
    return cursor.fetchone()


def _create_verification_code(cursor, phone_number):
    code = generate_verification_code()
    cursor.execute(
        'INSERT INTO verification_codes (phone_number, code, expires_at, used) '
        'VALUES (%s, %s, DATE_ADD(NOW(), INTERVAL %s MINUTE), 0)',
        (phone_number, code, Config.VERIFICATION_CODE_TTL_MINUTES),
    )
    code_id = cursor.lastrowid
    cursor.execute(
        'DELETE FROM verification_codes WHERE phone_number = %s AND id <> %s '
        'AND (used = 0 OR created_at < DATE_SUB(NOW(), INTERVAL %s MINUTE))',
        (phone_number, code_id, Config.VERIFICATION_MARKER_TTL_MINUTES),
    )
    _clear_attempts(phone_number)
    return code


def _seconds_since_last_code(cursor, phone_number):
    variants = phone_variants(phone_number)
    if not variants:
        return None
    cursor.execute(
        'SELECT TIMESTAMPDIFF(SECOND, created_at, NOW()) AS elapsed FROM verification_codes '
        'WHERE phone_number IN (' + _placeholders(variants) + ') ORDER BY id DESC LIMIT 1',
        tuple(variants),
    )
    row = cursor.fetchone()
    if row is None or row.get('elapsed') is None:
        return None
    return int(row['elapsed'])


def _has_recent_verification(cursor, phone_number):
    variants = phone_variants(phone_number)
    if not variants:
        return False
    cursor.execute(
        'SELECT id FROM verification_codes WHERE phone_number IN (' + _placeholders(variants) + ') '
        'AND used = 1 AND created_at >= DATE_SUB(NOW(), INTERVAL %s MINUTE) ORDER BY id DESC LIMIT 1',
        tuple(variants) + (Config.VERIFICATION_MARKER_TTL_MINUTES,),
    )
    return cursor.fetchone() is not None


def _consume_code(cursor, phone_number, code):
    if _is_blocked(phone_number):
        raise ApiError('Demasiados intentos. Solicita un nuevo código', 429)
    code_error = validate_code(code)
    if code_error:
        _register_failure(phone_number)
        raise ApiError(code_error, 400)
    normalized_code = code.strip()
    variants = phone_variants(phone_number)
    if not variants:
        raise ApiError('Código inválido o expirado', 400)
    cursor.execute(
        'SELECT * FROM verification_codes WHERE phone_number IN (' + _placeholders(variants) + ') '
        'AND code = %s AND used = 0 AND expires_at > NOW() ORDER BY id DESC LIMIT 1',
        tuple(variants) + (normalized_code,),
    )
    row = cursor.fetchone()
    if row is None:
        failures = _register_failure(phone_number)
        if failures >= Config.VERIFICATION_MAX_ATTEMPTS:
            raise ApiError('Demasiados intentos. Solicita un nuevo código', 429)
        raise ApiError('Código inválido o expirado', 400)
    _clear_attempts(phone_number)
    cursor.execute('UPDATE verification_codes SET used = 1 WHERE id = %s', (row['id'],))
    cursor.execute(
        'DELETE FROM verification_codes WHERE phone_number = %s AND id <> %s '
        'AND (used = 0 OR created_at < DATE_SUB(NOW(), INTERVAL %s MINUTE))',
        (phone_number, row['id'], Config.VERIFICATION_MARKER_TTL_MINUTES),
    )
    return row


def _user_payload(user):
    return {
        'id': str(user['id']),
        'phone_number': user['phone_number'],
        'full_name': user['full_name'],
        'email': user['email'] or '',
        'is_verified': bool(user['is_verified']),
        'is_driver': bool(user['is_driver']),
        'profile_image': user['profile_image'] or '',
        'rating': float(user['rating']) if user['rating'] is not None else 5.0,
        'total_trips': int(user['total_trips'] or 0),
        'wallet_balance': float(user['wallet_balance'] or 0),
        'referral_code': user['referral_code'] or '',
        'fav_places': user['fav'] or '',
    }


def _auth_payload(user, driver_profile=None):
    return {
        'access_token': user['token'],
        'token_type': 'bearer',
        'user': _user_payload(user),
        'driver_profile': dict(driver_profile) if driver_profile else None,
    }


def _usable_token(token):
    return isinstance(token, str) and token.startswith('avit_') and not token_is_expired(token)


@auth_bp.route('/register', methods=['POST'])
def register():
    data = json_body(required=True)
    kind, identifier = _login_identifier(data)
    if kind is None:
        raise ApiError(
            'El número de teléfono es inválido' if Config.LOGIN_METHOD == 1 else 'El correo electrónico es inválido',
            400,
        )
    phone_number = identifier if kind == 'phone' else None
    email_value = identifier if kind == 'email' else (data.get('email') or '').strip() or None
    name_error = validate_full_name(data.get('full_name'))
    if name_error:
        raise ApiError(name_error, 400)
    if kind == 'email':
        email_error = validate_email(email_value)
        if email_error:
            raise ApiError(email_error, 400)
    password_error = validate_password(data.get('password'))
    if password_error:
        raise ApiError(password_error, 400)

    cursor = g.db.cursor()
    try:
        if _find_user(cursor, kind, identifier):
            return error_json(
                'Este correo ya está registrado' if kind == 'email' else 'Este número ya está registrado',
                409,
            )
        if kind == 'email':
            if not Config.REQUIRE_VERIFICATION_ON_LOGIN and Config.EMAIL_PROVIDER == 'none':
                token = generate_token()
                cursor.execute(
                    'INSERT INTO users (phone_number, full_name, email, password, is_verified, token, referral_code) '
                    'VALUES (%s, %s, %s, %s, 1, %s, %s)',
                    (
                        phone_number,
                        data.get('full_name').strip(),
                        email_value,
                        generate_password_hash(data.get('password')),
                        token,
                        generate_referral_code(),
                    ),
                )
                user_id = cursor.lastrowid
                g.db.commit()
                cursor.execute('SELECT * FROM users WHERE id = %s', (user_id,))
                user = cursor.fetchone()
                return success_json(_auth_payload(user, None), 201)
            raise ApiError(
                'El registro por correo requiere verificación por email; configura EMAIL_PROVIDER',
                501,
            )
        elapsed = _seconds_since_last_code(cursor, phone_number)
        if elapsed is not None and elapsed < Config.RESEND_THROTTLE_SECONDS:
            remaining = Config.RESEND_THROTTLE_SECONDS - elapsed
            return error_json(
                'Espera ' + str(max(1, remaining)) + ' segundos antes de solicitar otro código',
                429,
                headers={'Retry-After': str(max(1, remaining))},
            )
        code = _create_verification_code(cursor, phone_number)
        g.db.commit()
    finally:
        cursor.close()

    send_verification_code(phone_number, code)
    payload = {
        'message': 'Código de verificación enviado',
        'verification_required': True,
    }
    if Config.EXPOSE_VERIFICATION_CODES:
        payload['dev_code'] = code
    return success_json(payload, 201)


@auth_bp.route('/verify-phone', methods=['POST'])
def verify_phone():
    data = json_body(required=True)
    phone_number = normalize_phone(data.get('phone_number') or data.get('identifier'))
    if not phone_number:
        raise ApiError('El número de teléfono es inválido', 400)
    cursor = g.db.cursor()
    try:
        _consume_code(cursor, phone_number, data.get('code'))
        user = _find_user_by_phone(cursor, phone_number)
        if user is not None and not user['is_verified']:
            cursor.execute('UPDATE users SET is_verified = 1 WHERE id = %s', (user['id'],))
        g.db.commit()
    finally:
        cursor.close()
    return success_json({'verified': True}, 200)


@auth_bp.route('/resend-code', methods=['POST'])
def resend_code():
    data = json_body(required=True)
    phone_number = normalize_phone(data.get('phone_number') or data.get('identifier'))
    if not phone_number:
        raise ApiError('El número de teléfono es inválido', 400)
    cursor = g.db.cursor()
    try:
        elapsed = _seconds_since_last_code(cursor, phone_number)
        if elapsed is not None and elapsed < Config.RESEND_THROTTLE_SECONDS:
            remaining = Config.RESEND_THROTTLE_SECONDS - elapsed
            return error_json(
                'Debes esperar ' + str(remaining) + ' segundos para solicitar otro código',
                429,
                headers={'Retry-After': str(max(1, remaining))},
            )
        code = _create_verification_code(cursor, phone_number)
        g.db.commit()
    finally:
        cursor.close()
    send_verification_code(phone_number, code)
    payload = {'message': 'Código de verificación reenviado'}
    if Config.EXPOSE_VERIFICATION_CODES:
        payload['dev_code'] = code
    return success_json(payload, 200)


@auth_bp.route('/complete-registration', methods=['POST'])
def complete_registration():
    data = json_body(required=True)
    phone_number = normalize_phone(data.get('phone_number') or data.get('identifier'))
    if not phone_number:
        raise ApiError('El número de teléfono es inválido', 400)
    name_error = validate_full_name(data.get('full_name'))
    if name_error:
        raise ApiError(name_error, 400)
    email_error = validate_email(data.get('email'))
    if email_error:
        raise ApiError(email_error, 400)
    password_error = validate_password(data.get('password'))
    if password_error:
        raise ApiError(password_error, 400)

    cursor = g.db.cursor()
    try:
        if _find_user_by_phone(cursor, phone_number):
            return error_json('Este número ya está registrado', 409)
        if not _has_recent_verification(cursor, phone_number):
            return error_json('El teléfono no ha sido verificado', 403)
        token = generate_token()
        cursor.execute(
            'INSERT INTO users (phone_number, full_name, email, password, is_verified, token, referral_code) '
            'VALUES (%s, %s, %s, %s, 1, %s, %s)',
            (
                phone_number,
                data.get('full_name').strip(),
                (data.get('email') or '').strip() or None,
                generate_password_hash(data.get('password')),
                token,
                generate_referral_code(),
            ),
        )
        user_id = cursor.lastrowid
        g.db.commit()
        cursor.execute('SELECT * FROM users WHERE id = %s', (user_id,))
        user = cursor.fetchone()
    except pymysql.err.IntegrityError:
        g.db.rollback()
        logger.warning('Intento de registro duplicado para %s', mask_phone(phone_number))
        return error_json('Este número ya está registrado', 409)
    finally:
        cursor.close()

    return success_json(_auth_payload(user, None), 201)


@auth_bp.route('/login', methods=['POST'])
def login():
    data = json_body(required=True)
    kind, identifier = _login_identifier(data)
    password = data.get('password')
    if kind is None or not isinstance(password, str) or not password:
        return error_json('Credenciales inválidas', 401)

    cursor = g.db.cursor()
    try:
        user = _find_user(cursor, kind, identifier)
        if user is None or not password_matches(user['password'], password):
            logger.warning('Inicio de sesión fallido para %s', mask_phone(identifier))
            return error_json('Credenciales inválidas', 401)
        if kind == 'phone' and not user['is_verified']:
            elapsed = _seconds_since_last_code(cursor, phone_number)
            code = None
            if elapsed is None or elapsed >= Config.RESEND_THROTTLE_SECONDS:
                code = _create_verification_code(cursor, phone_number)
                g.db.commit()
            if code is not None:
                send_verification_code(phone_number, code)
            payload = {'verification_required': True}
            if code is not None and Config.EXPOSE_VERIFICATION_CODES:
                payload['dev_code'] = code
            return error_json('not_verified', 403, data=payload)
        if not password_is_hashed(user['password']):
            cursor.execute(
                'UPDATE users SET password = %s WHERE id = %s',
                (generate_password_hash(password), user['id']),
            )
        token = user['token']
        if not _usable_token(token):
            token = generate_token()
            cursor.execute('UPDATE users SET token = %s WHERE id = %s', (token, user['id']))
            user['token'] = token
        g.db.commit()
        driver_profile = None
        if user['is_driver']:
            cursor.execute('SELECT * FROM drivers WHERE user_id = %s', (user['id'],))
            driver_profile = cursor.fetchone()
    finally:
        cursor.close()

    return success_json(_auth_payload(user, driver_profile), 200)


@auth_bp.route('/logout', methods=['POST'])
@require_auth
def logout():
    cursor = g.db.cursor()
    try:
        cursor.execute('UPDATE users SET token = NULL WHERE id = %s', (g.user['id'],))
        g.db.commit()
    finally:
        cursor.close()
    return success_json({'message': 'Sesión cerrada correctamente'}, 200)


@auth_bp.route('/password-reset/request', methods=['POST'])
def password_reset_request():
    data = json_body(required=True)
    kind, identifier = _login_identifier(data)
    message = 'Si el número está registrado recibirás un código de verificación'
    if kind is None:
        return success_json({'message': message}, 200)
    if kind == 'email':
        message = 'Si el correo está registrado recibirás un código de verificación'
    phone_number = identifier

    code = None
    cursor = g.db.cursor()
    try:
        user = _find_user(cursor, kind, identifier)
        if user is not None and kind == 'phone':
            elapsed = _seconds_since_last_code(cursor, phone_number)
            if elapsed is None or elapsed >= Config.RESEND_THROTTLE_SECONDS:
                code = _create_verification_code(cursor, phone_number)
                g.db.commit()
    finally:
        cursor.close()

    if code is not None:
        send_verification_code(phone_number, code)
    payload = {'message': message}
    if code is not None and Config.EXPOSE_VERIFICATION_CODES:
        payload['dev_code'] = code
    return success_json(payload, 200)


@auth_bp.route('/password-reset/confirm', methods=['POST'])
def password_reset_confirm():
    data = json_body(required=True)
    kind, identifier = _login_identifier(data)
    if kind is None:
        raise ApiError('El número de teléfono es inválido', 400)
    phone_number = identifier
    password_error = validate_password(data.get('new_password'))
    if password_error:
        raise ApiError(password_error, 400)

    cursor = g.db.cursor()
    try:
        user = _find_user(cursor, kind, identifier)
        if user is None:
            raise ApiError('Código inválido o expirado', 400)
        if kind == 'email':
            raise ApiError(
                'La recuperación por correo requiere verificación por email; configura EMAIL_PROVIDER',
                501,
            )
        _consume_code(cursor, phone_number, data.get('code'))
        cursor.execute(
            'UPDATE users SET password = %s, token = NULL, is_verified = 1 WHERE id = %s',
            (generate_password_hash(data.get('new_password')), user['id']),
        )
        g.db.commit()
    finally:
        cursor.close()

    return success_json({'message': 'Contraseña actualizada correctamente'}, 200)
