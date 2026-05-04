from flask import Blueprint, g

from utils.helpers import ApiError, json_body, require_auth, success_json
from utils.validators import (
    validate_email,
    validate_fav_places,
    validate_full_name,
    validate_profile_image,
)

passenger_bp = Blueprint('passenger', __name__)


def _fetch_user(cursor, user_id):
    cursor.execute('SELECT * FROM users WHERE id = %s', (user_id,))
    return cursor.fetchone()


def _profile_payload(user):
    return {
        'id': int(user['id']),
        'phone_number': user['phone_number'],
        'full_name': user['full_name'],
        'email': user['email'] or '',
        'profile_image': user['profile_image'] or '',
        'rating': float(user['rating']) if user['rating'] is not None else 5.0,
        'total_trips': int(user['total_trips'] or 0),
        'wallet_balance': float(user['wallet_balance'] or 0),
        'referral_code': user['referral_code'] or '',
        'is_verified': bool(user['is_verified']),
        'is_driver': bool(user['is_driver']),
        'fav_places': user['fav'] or '',
    }


@passenger_bp.route('/profile', methods=['GET'])
@require_auth
def get_profile():
    cursor = g.db.cursor()
    try:
        user = _fetch_user(cursor, g.user['id'])
    finally:
        cursor.close()
    if user is None:
        raise ApiError('Usuario no encontrado', 404)
    return success_json(_profile_payload(user), 200)


@passenger_bp.route('/profile', methods=['PUT'])
@require_auth
def update_profile():
    data = json_body(required=True)
    update_fields = []
    params = []

    if 'full_name' in data:
        name_error = validate_full_name(data.get('full_name'))
        if name_error:
            raise ApiError(name_error, 400)
        update_fields.append('full_name = %s')
        params.append(data.get('full_name').strip())

    if 'email' in data:
        email_error = validate_email(data.get('email'))
        if email_error:
            raise ApiError(email_error, 400)
        email_value = (data.get('email') or '').strip()
        update_fields.append('email = %s')
        params.append(email_value or None)

    if 'profile_image' in data:
        image_error = validate_profile_image(data.get('profile_image'))
        if image_error:
            raise ApiError(image_error, 400)
        image_value = (data.get('profile_image') or '').strip()
        update_fields.append('profile_image = %s')
        params.append(image_value or None)

    if 'fav_places' in data:
        fav_value, fav_error = validate_fav_places(data.get('fav_places'))
        if fav_error:
            raise ApiError(fav_error, 400)
        update_fields.append('fav = %s')
        params.append(fav_value)

    if not update_fields:
        raise ApiError('No hay campos para actualizar', 400)

    cursor = g.db.cursor()
    try:
        params.append(g.user['id'])
        cursor.execute('UPDATE users SET ' + ', '.join(update_fields) + ' WHERE id = %s', params)
        g.db.commit()
        user = _fetch_user(cursor, g.user['id'])
    finally:
        cursor.close()
    if user is None:
        raise ApiError('Usuario no encontrado', 404)
    return success_json(_profile_payload(user), 200)


@passenger_bp.route('/favplace', methods=['PUT'])
@require_auth
def update_fav_place():
    data = json_body(required=True)
    fav_value, fav_error = validate_fav_places(data.get('fav'))
    if fav_error:
        raise ApiError(fav_error, 400)
    cursor = g.db.cursor()
    try:
        cursor.execute('UPDATE users SET fav = %s WHERE id = %s', (fav_value, g.user['id']))
        g.db.commit()
    finally:
        cursor.close()
    return success_json({'fav': fav_value or ''}, 200)


@passenger_bp.route('/stats', methods=['GET'])
@require_auth
def get_stats():
    cursor = g.db.cursor()
    try:
        user = _fetch_user(cursor, g.user['id'])
        cursor.execute(
            'SELECT '
            "COALESCE(SUM(status IN ('completed', 'waiting_for_rating')), 0) AS finished_trips, "
            "COALESCE(SUM(CASE WHEN status IN ('completed', 'waiting_for_rating') "
            'THEN COALESCE(final_price, estimated_price) ELSE 0 END), 0) AS total_spent, '
            "COALESCE(SUM(status = 'cancelled'), 0) AS cancelled_trips "
            'FROM trips WHERE passenger_id = %s',
            (g.user['id'],),
        )
        totals = cursor.fetchone()
    finally:
        cursor.close()
    if user is None:
        raise ApiError('Usuario no encontrado', 404)

    finished = int(totals['finished_trips'] or 0)
    stored_trips = int(user['total_trips'] or 0)
    return success_json(
        {
            'total_trips': max(finished, stored_trips),
            'total_spent': float(totals['total_spent'] or 0),
            'avg_rating': float(user['rating']) if user['rating'] is not None else 5.0,
            'cancelled_trips': int(totals['cancelled_trips'] or 0),
            'member_since': user['created_at'],
        },
        200,
    )


@passenger_bp.route('/scheduled-trips', methods=['GET'])
@require_auth
def get_scheduled_trips():
    return success_json({'trips': []}, 200)
