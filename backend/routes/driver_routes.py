import json
import logging
import math
from datetime import date, datetime, timedelta

import pymysql
from flask import Blueprint, g, request

from config import Config
from utils.helpers import (
    ApiError,
    calculate_distance,
    create_notification,
    error_json,
    json_body,
    require_auth,
    success_json,
)
from utils.validators import validate_driver_payload

logger = logging.getLogger(__name__)

driver_bp = Blueprint('driver', __name__)

DAY_NAMES = ('Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom')


def _driver_for_user(cursor, user_id):
    cursor.execute('SELECT * FROM drivers WHERE user_id = %s', (user_id,))
    return cursor.fetchone()


def _require_driver(cursor, user_id):
    driver = _driver_for_user(cursor, user_id)
    if driver is None:
        raise ApiError('Perfil de conductor no encontrado', 404)
    return driver


def _driver_payload(driver):
    payload = dict(driver)
    payload['is_online'] = bool(driver['is_online'])
    payload['rating'] = float(driver['rating']) if driver['rating'] is not None else 5.0
    payload['total_trips'] = int(driver['total_trips'] or 0)
    payload['acceptance_rate'] = (
        float(driver['acceptance_rate']) if driver['acceptance_rate'] is not None else 100.0
    )
    payload['cancellation_rate'] = (
        float(driver['cancellation_rate']) if driver['cancellation_rate'] is not None else 0.0
    )
    payload['current_lat'] = float(driver['current_lat']) if driver['current_lat'] is not None else None
    payload['current_lng'] = float(driver['current_lng']) if driver['current_lng'] is not None else None
    for field in ('pagomovil_phone', 'pagomovil_ci', 'pagomovil_bank'):
        payload[field] = driver.get(field) or ''
    return payload


def _license_expired(driver):
    expiry = driver.get('license_expiry')
    if not expiry:
        return True
    if isinstance(expiry, datetime):
        return expiry.date() < date.today()
    try:
        return datetime.strptime(str(expiry)[:10], '%Y-%m-%d').date() < date.today()
    except (TypeError, ValueError):
        return True


def _missing_driver_fields(driver):
    required = (
        'license_number',
        'license_expiry',
        'vehicle_make',
        'vehicle_model',
        'vehicle_plate',
        'vehicle_color',
        'pagomovil_phone',
        'pagomovil_ci',
        'pagomovil_bank',
    )
    return [field for field in required if not driver.get(field)]


def _parse_rejected(raw_value):
    if not raw_value:
        return set()
    if isinstance(raw_value, (bytes, bytearray)):
        raw_value = raw_value.decode('utf-8', 'replace')
    if isinstance(raw_value, str):
        try:
            parsed = json.loads(raw_value)
        except (TypeError, ValueError):
            return set()
    else:
        parsed = raw_value
    if not isinstance(parsed, list):
        return set()
    return {str(item) for item in parsed}


def _coordinate(value, label):
    try:
        number = float(value)
    except (TypeError, ValueError):
        raise ApiError(label + ' inválida', 400)
    if not math.isfinite(number):
        raise ApiError(label + ' inválida', 400)
    return number


def _trip_row(cursor, trip_id, driver_id):
    cursor.execute(
        'SELECT t.*, u.full_name AS passenger_name, u.phone_number AS passenger_phone, '
        'u.rating AS passenger_user_rating '
        'FROM trips t JOIN users u ON t.passenger_id = u.id '
        'WHERE t.id = %s AND t.driver_id = %s',
        (trip_id, driver_id),
    )
    return cursor.fetchone()


def _format_trip(row):
    price = float(row['estimated_price'] or 0)
    distance = float(row['estimated_distance'] or 0)
    duration = int(row['estimated_duration'] or 0)
    passenger_user_rating = (
        float(row['passenger_user_rating']) if row['passenger_user_rating'] is not None else 5.0
    )
    return {
        'id': row['id'],
        'trip_id': row['id'],
        'status': row['status'],
        'price': price,
        'estimated_price': price,
        'estimated_distance': distance,
        'estimated_duration': duration,
        'trip_distance': distance,
        'trip_duration': duration,
        'origin_address': row['origin_address'],
        'destination_address': row['dest_address'],
        'origin': {
            'address': row['origin_address'],
            'lat': float(row['origin_lat']),
            'lng': float(row['origin_lng']),
        },
        'destination': {
            'address': row['dest_address'],
            'lat': float(row['dest_lat']),
            'lng': float(row['dest_lng']),
        },
        'vehicle_type': row['vehicle_type'] or 'economy',
        'payment_method': row['payment_method'] or 'cash',
        'passenger_name': row['passenger_name'],
        'passenger_phone': row['passenger_phone'],
        'passenger_rating': row['passenger_rating'],
        'passenger': {
            'name': row['passenger_name'],
            'phone': row['passenger_phone'],
            'rating': passenger_user_rating,
        },
        'passenger_payment_confirmed': bool(row['passenger_payment_confirmed']),
        'driver_payment_confirmed': bool(row['driver_payment_confirmed']),
        'created_at': row['created_at'],
        'driver_rating': row['driver_rating'],
        'passenger_rated': row['passenger_rating'] is not None,
        'driver_rated': row['driver_rating'] is not None,
    }


def _available_trip(row, driver):
    origin_lat = float(row['origin_lat'])
    origin_lng = float(row['origin_lng'])
    distance_to_pickup = 0.0
    if driver['current_lat'] is not None and driver['current_lng'] is not None:
        distance_to_pickup = calculate_distance(
            driver['current_lat'],
            driver['current_lng'],
            origin_lat,
            origin_lng,
        )
    radius = round(distance_to_pickup, 2)
    eta = max(1, int(distance_to_pickup * 3)) if distance_to_pickup > 0 else 0
    price = float(row['estimated_price'] or 0)
    distance = float(row['estimated_distance'] or 0)
    duration = int(row['estimated_duration'] or 0)
    passenger_rating = (
        float(row['passenger_user_rating']) if row['passenger_user_rating'] is not None else 5.0
    )
    return {
        'trip_id': row['id'],
        'id': row['id'],
        'status': row['status'],
        'price': price,
        'estimated_price': price,
        'estimated_distance': distance,
        'estimated_duration': duration,
        'distance_to_pickup': radius,
        'pickup_eta_minutes': eta,
        'trip_distance': distance,
        'trip_duration': duration,
        'origin_address': row['origin_address'],
        'destination_address': row['dest_address'],
        'vehicle_type': row['vehicle_type'] or 'economy',
        'payment_method': row['payment_method'] or 'cash',
        'passenger_name': row['passenger_name'],
        'passenger_phone': row['passenger_phone'],
        'passenger_rating': passenger_rating,
        'passenger': {
            'name': row['passenger_name'],
            'phone': row['passenger_phone'],
            'rating': passenger_rating,
        },
        'origin': {
            'address': row['origin_address'],
            'lat': origin_lat,
            'lng': origin_lng,
        },
        'destination': {
            'address': row['dest_address'],
            'lat': float(row['dest_lat']),
            'lng': float(row['dest_lng']),
        },
        'created_at': row['created_at'],
    }


def _insert_driver(cursor, user_id, cleaned):
    cursor.execute(
        'INSERT INTO drivers '
        '(user_id, license_number, license_expiry, vehicle_make, vehicle_model, vehicle_year, '
        'vehicle_plate, vehicle_color, pagomovil_phone, pagomovil_ci, pagomovil_bank) '
        'VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)',
        (
            user_id,
            cleaned['license_number'],
            cleaned['license_expiry'],
            cleaned['vehicle_make'],
            cleaned['vehicle_model'],
            cleaned['vehicle_year'],
            cleaned['vehicle_plate'],
            cleaned['vehicle_color'],
            cleaned['pagomovil_phone'],
            cleaned['pagomovil_ci'],
            cleaned['pagomovil_bank'],
        ),
    )


@driver_bp.route('/register', methods=['POST'])
@require_auth
def register_driver():
    data = json_body(required=True)
    cleaned, errors = validate_driver_payload(data, partial=False)
    if errors:
        raise ApiError('Datos inválidos: ' + '; '.join(errors), 400)

    cursor = g.db.cursor()
    try:
        if _driver_for_user(cursor, g.user['id']) is not None:
            return error_json('El perfil de conductor ya existe', 409)
        _insert_driver(cursor, g.user['id'], cleaned)
        cursor.execute('UPDATE users SET is_driver = 1 WHERE id = %s', (g.user['id'],))
        g.db.commit()
        driver = _driver_for_user(cursor, g.user['id'])
    except pymysql.err.IntegrityError:
        g.db.rollback()
        logger.warning('Licencia o placa duplicada para el usuario %s', g.user['id'])
        raise ApiError('La licencia o la placa ya están registradas', 409)
    finally:
        cursor.close()

    return success_json(_driver_payload(driver), 201)


@driver_bp.route('/profile', methods=['GET'])
@require_auth
def get_driver_profile():
    cursor = g.db.cursor()
    try:
        driver = _driver_for_user(cursor, g.user['id'])
    finally:
        cursor.close()
    if driver is None:
        return success_json(None, 200)
    return success_json(_driver_payload(driver), 200)


@driver_bp.route('/profile', methods=['PUT'])
@require_auth
def update_driver_profile():
    data = json_body(required=True)
    cleaned, errors = validate_driver_payload(data, partial=True)
    if errors:
        raise ApiError('Datos inválidos: ' + '; '.join(errors), 400)
    if not cleaned:
        raise ApiError('No hay campos para actualizar', 400)

    cursor = g.db.cursor()
    try:
        if _driver_for_user(cursor, g.user['id']) is None:
            raise ApiError('Perfil de conductor no encontrado', 404)
        fields = [field + ' = %s' for field in cleaned]
        params = list(cleaned.values())
        params.append(g.user['id'])
        cursor.execute('UPDATE drivers SET ' + ', '.join(fields) + ' WHERE user_id = %s', params)
        g.db.commit()
        driver = _driver_for_user(cursor, g.user['id'])
    except pymysql.err.IntegrityError:
        g.db.rollback()
        logger.warning('Licencia o placa duplicada para el usuario %s', g.user['id'])
        raise ApiError('La licencia o la placa ya están registradas', 409)
    finally:
        cursor.close()

    return success_json(_driver_payload(driver), 200)


@driver_bp.route('/toggle-online', methods=['POST'])
@require_auth
def toggle_online():
    cursor = g.db.cursor()
    try:
        driver = _require_driver(cursor, g.user['id'])
        new_status = not bool(driver['is_online'])
        if new_status:
            missing = _missing_driver_fields(driver)
            if missing:
                raise ApiError('Completa tu perfil de conductor antes de conectarte', 409)
            if _license_expired(driver):
                raise ApiError('Tu licencia de conducir está vencida', 409)
        cursor.execute('UPDATE drivers SET is_online = %s WHERE id = %s', (new_status, driver['id']))
        g.db.commit()
    finally:
        cursor.close()
    return success_json({'is_online': bool(new_status)}, 200)


@driver_bp.route('/location', methods=['POST'])
@require_auth
def update_location():
    data = json_body(required=True)
    latitude = _coordinate(data.get('latitude'), 'Latitud')
    longitude = _coordinate(data.get('longitude'), 'Longitud')
    if not -90 <= latitude <= 90:
        raise ApiError('La latitud debe estar entre -90 y 90', 400)
    if not -180 <= longitude <= 180:
        raise ApiError('La longitud debe estar entre -180 y 180', 400)

    cursor = g.db.cursor()
    try:
        driver = _require_driver(cursor, g.user['id'])
        cursor.execute(
            'UPDATE drivers SET current_lat = %s, current_lng = %s WHERE id = %s',
            (latitude, longitude, driver['id']),
        )
        g.db.commit()
    finally:
        cursor.close()
    return success_json({'message': 'Ubicación actualizada'}, 200)


@driver_bp.route('/available-trips', methods=['GET'])
@require_auth
def available_trips():
    cursor = g.db.cursor()
    try:
        driver = _require_driver(cursor, g.user['id'])
        if not driver['is_online']:
            return success_json({'trips': [], 'count': 0, 'driver_online': False}, 200)
        cursor.execute(
            'SELECT t.*, u.full_name AS passenger_name, u.phone_number AS passenger_phone, '
            'u.rating AS passenger_user_rating '
            'FROM trips t JOIN users u ON t.passenger_id = u.id '
            "WHERE t.status = 'searching' AND t.driver_id IS NULL "
            'AND t.created_at >= DATE_SUB(NOW(), INTERVAL 20 MINUTE) '
            'ORDER BY t.created_at DESC'
        )
        rows = cursor.fetchall()
    finally:
        cursor.close()

    driver_id = str(driver['id'])
    trips = []
    for row in rows:
        rejected = _parse_rejected(row.get('rejected_drivers'))
        if driver_id in rejected:
            continue
        trips.append(_available_trip(row, driver))
    trips.sort(key=lambda item: item['distance_to_pickup'])
    return success_json({'trips': trips, 'count': len(trips), 'driver_online': True}, 200)


@driver_bp.route('/trips/<trip_id>/accept', methods=['POST'])
@require_auth
def accept_trip(trip_id):
    cursor = g.db.cursor()
    try:
        driver = _require_driver(cursor, g.user['id'])
        if not driver['is_online']:
            raise ApiError('Debes estar en línea para aceptar viajes', 409)
        if _missing_driver_fields(driver):
            raise ApiError('Completa tu perfil de conductor antes de aceptar viajes', 409)
        if _license_expired(driver):
            raise ApiError('Tu licencia de conducir está vencida', 409)
        cursor.execute(
            "SELECT id FROM trips WHERE driver_id = %s AND status IN "
            "('driver_assigned', 'driver_arriving', 'in_progress', 'pending_payment')",
            (driver['id'],),
        )
        if cursor.fetchone() is not None:
            raise ApiError('Ya tienes un viaje activo', 409)
        cursor.execute(
            "UPDATE trips SET driver_id = %s, status = 'driver_assigned', driver_assigned_at = NOW() "
            "WHERE id = %s AND status = 'searching' AND driver_id IS NULL",
            (driver['id'], trip_id),
        )
        if cursor.rowcount == 0:
            g.db.rollback()
            raise ApiError('El viaje ya no está disponible', 409)
        cursor.execute('SELECT passenger_id FROM trips WHERE id = %s', (trip_id,))
        accepted = cursor.fetchone()
        create_notification(
            cursor,
            accepted['passenger_id'] if accepted else None,
            'Conductor en camino',
            g.user['full_name'] + ' aceptó tu viaje y se dirige al punto de recogida.',
            'trip_accepted',
            trip_id,
        )
        g.db.commit()
        row = _trip_row(cursor, trip_id, driver['id'])
    finally:
        cursor.close()
    if row is None:
        raise ApiError('El viaje ya no está disponible', 409)
    return success_json(_format_trip(row), 200)


@driver_bp.route('/trips/<trip_id>/reject', methods=['POST'])
@require_auth
def reject_trip(trip_id):
    cursor = g.db.cursor()
    try:
        driver = _require_driver(cursor, g.user['id'])
        cursor.execute('SELECT rejected_drivers FROM trips WHERE id = %s', (trip_id,))
        trip = cursor.fetchone()
        if trip is None:
            raise ApiError('Viaje no encontrado', 404)
        rejected = _parse_rejected(trip['rejected_drivers'])
        rejected.add(str(driver['id']))
        cursor.execute(
            'UPDATE trips SET rejected_drivers = %s WHERE id = %s',
            (json.dumps(sorted(rejected)), trip_id),
        )
        g.db.commit()
    finally:
        cursor.close()
    return success_json({'message': 'Viaje rechazado', 'trip_id': trip_id}, 200)


@driver_bp.route('/trips/<trip_id>/cancel', methods=['POST'])
@require_auth
def cancel_assigned_trip(trip_id):
    data = json_body(required=False)
    cursor = g.db.cursor()
    try:
        driver = _require_driver(cursor, g.user['id'])
        trip = _trip_row(cursor, trip_id, driver['id'])
        if trip is None:
            raise ApiError('Viaje no encontrado', 404)
        if trip['status'] not in ('driver_assigned', 'driver_arriving'):
            raise ApiError('El viaje no se puede liberar en su estado actual', 409)
        rejected = _parse_rejected(trip['rejected_drivers'])
        rejected.add(str(driver['id']))
        cursor.execute(
            "UPDATE trips SET driver_id = NULL, status = 'searching', "
            'driver_assigned_at = NULL, rejected_drivers = %s '
            "WHERE id = %s AND driver_id = %s "
            "AND status IN ('driver_assigned', 'driver_arriving')",
            (json.dumps(sorted(rejected)), trip_id, driver['id']),
        )
        if cursor.rowcount == 0:
            g.db.rollback()
            raise ApiError('El viaje ya no está asignado a tu cuenta', 409)
        create_notification(
            cursor,
            trip['passenger_id'],
            'Conductor liberado',
            'Tu conductor no pudo continuar con el viaje. Estamos buscando otro conductor.',
            'trip_cancelled_by_driver',
            trip_id,
        )
        g.db.commit()
    finally:
        cursor.close()
    return success_json(
        {'trip_id': trip_id, 'status': 'searching', 'message': 'Viaje liberado'},
        200,
    )


@driver_bp.route('/trips/<trip_id>/start', methods=['POST'])
@require_auth
def start_trip(trip_id):
    cursor = g.db.cursor()
    try:
        driver = _require_driver(cursor, g.user['id'])
        trip = _trip_row(cursor, trip_id, driver['id'])
        if trip is None:
            raise ApiError('Viaje no encontrado', 404)
        if trip['status'] not in ('driver_assigned', 'driver_arriving'):
            raise ApiError('El viaje no se puede iniciar en su estado actual', 409)
        cursor.execute(
            "UPDATE trips SET status = 'in_progress', started_at = NOW() WHERE id = %s",
            (trip_id,),
        )
        create_notification(
            cursor,
            trip['passenger_id'],
            'Viaje iniciado',
            'Tu viaje ha comenzado. Comparte tu recorrido si quieres mayor seguridad.',
            'trip_started',
            trip_id,
        )
        g.db.commit()
        row = _trip_row(cursor, trip_id, driver['id'])
    finally:
        cursor.close()
    return success_json(_format_trip(row), 200)


@driver_bp.route('/trips/<trip_id>/complete', methods=['POST'])
@require_auth
def complete_trip(trip_id):
    cursor = g.db.cursor()
    try:
        driver = _require_driver(cursor, g.user['id'])
        trip = _trip_row(cursor, trip_id, driver['id'])
        if trip is None:
            raise ApiError('Viaje no encontrado', 404)
        if trip['status'] != 'in_progress':
            raise ApiError('El viaje no está en curso', 409)
        cursor.execute(
            "UPDATE trips SET status = 'pending_payment', actual_end_time = NOW(), "
            'final_price = COALESCE(final_price, estimated_price) WHERE id = %s',
            (trip_id,),
        )
        create_notification(
            cursor,
            trip['passenger_id'],
            'Viaje completado',
            'Llegaste a tu destino. Realiza el pago para cerrar el viaje.',
            'trip_completed',
            trip_id,
        )
        g.db.commit()
    finally:
        cursor.close()
    return success_json({'id': trip_id, 'status': 'pending_payment'}, 200)


@driver_bp.route('/trips/<trip_id>/confirm-payment', methods=['POST'])
@require_auth
def confirm_payment(trip_id):
    cursor = g.db.cursor()
    try:
        driver = _require_driver(cursor, g.user['id'])
        trip = _trip_row(cursor, trip_id, driver['id'])
        if trip is None:
            raise ApiError('Viaje no encontrado', 404)
        if trip['status'] != 'pending_payment':
            raise ApiError('El viaje no está pendiente de pago', 409)
        cursor.execute(
            'UPDATE trips SET driver_payment_confirmed = 1, '
            'driver_payment_confirmed_at = NOW() WHERE id = %s',
            (trip_id,),
        )
        cursor.execute(
            'SELECT passenger_payment_confirmed FROM trips WHERE id = %s',
            (trip_id,),
        )
        updated = cursor.fetchone()
        status = 'pending_payment'
        if updated is not None and updated['passenger_payment_confirmed']:
            cursor.execute("UPDATE trips SET status = 'waiting_for_rating' WHERE id = %s", (trip_id,))
            status = 'waiting_for_rating'
            create_notification(
                cursor,
                trip['passenger_id'],
                'Pago confirmado',
                'El conductor confirmó tu pago. Califica tu viaje para finalizar.',
                'payment_confirmed',
                trip_id,
            )
        g.db.commit()
    finally:
        cursor.close()
    return success_json({'id': trip_id, 'status': status}, 200)


@driver_bp.route('/current-trip', methods=['GET'])
@require_auth
def current_trip():
    cursor = g.db.cursor()
    try:
        driver = _driver_for_user(cursor, g.user['id'])
        if driver is None:
            return success_json(None, 200)
        cursor.execute(
            'SELECT t.*, u.full_name AS passenger_name, u.phone_number AS passenger_phone, '
            'u.rating AS passenger_user_rating '
            'FROM trips t JOIN users u ON t.passenger_id = u.id '
            'WHERE t.driver_id = %s AND ('
            "t.status IN ('driver_assigned', 'driver_arriving', 'in_progress', 'pending_payment') "
            "OR (t.status = 'waiting_for_rating' AND t.driver_rating IS NULL)"
            ') ORDER BY t.created_at DESC LIMIT 1',
            (driver['id'],),
        )
        row = cursor.fetchone()
    finally:
        cursor.close()
    if row is None:
        return success_json(None, 200)
    return success_json(_format_trip(row), 200)


@driver_bp.route('/history', methods=['GET'])
@require_auth
def driver_history():
    skip = request.args.get('skip', type=int) or 0
    limit = request.args.get('limit', type=int) or 20
    skip = max(0, skip)
    limit = min(max(1, limit), 100)
    status = (request.args.get('status') or '').strip()

    cursor = g.db.cursor()
    try:
        driver = _driver_for_user(cursor, g.user['id'])
        if driver is None:
            return success_json({'trips': [], 'total': 0}, 200)
        filters = 't.driver_id = %s'
        params = [driver['id']]
        if status:
            filters += ' AND t.status = %s'
            params.append(status)
        cursor.execute(
            'SELECT COUNT(*) AS total FROM trips t WHERE ' + filters,
            params,
        )
        total = int(cursor.fetchone()['total'] or 0)
        cursor.execute(
            'SELECT t.*, u.full_name AS passenger_name, u.phone_number AS passenger_phone '
            'FROM trips t JOIN users u ON t.passenger_id = u.id '
            'WHERE ' + filters + ' ORDER BY t.created_at DESC LIMIT %s OFFSET %s',
            params + [limit, skip],
        )
        rows = cursor.fetchall()
    finally:
        cursor.close()

    trips = []
    for row in rows:
        price = row['final_price'] if row['final_price'] is not None else row['estimated_price']
        trips.append(
            {
                'trip_id': row['id'],
                'status': row['status'],
                'origin_address': row['origin_address'],
                'destination_address': row['dest_address'],
                'total_price': float(price or 0),
                'created_at': row['created_at'],
                'passenger_rating': row['passenger_rating'],
                'driver_rating': row['driver_rating'],
                'passenger': {
                    'name': row['passenger_name'],
                    'phone': row['passenger_phone'],
                },
                'vehicle_type': row['vehicle_type'] or 'economy',
                'payment_method': row['payment_method'] or 'cash',
            }
        )
    return success_json({'trips': trips, 'total': total}, 200)


@driver_bp.route('/earnings', methods=['GET'])
@require_auth
def driver_earnings():
    period = (request.args.get('period') or 'week').strip().lower()
    if period not in ('today', 'week', 'month'):
        raise ApiError('El período debe ser today, week o month', 400)

    today = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
    if period == 'today':
        start = today
    elif period == 'week':
        start = today - timedelta(days=6)
    else:
        start = today - timedelta(days=29)

    cursor = g.db.cursor()
    try:
        driver = _driver_for_user(cursor, g.user['id'])
        rows = []
        if driver is not None:
            cursor.execute(
                'SELECT DATE(actual_end_time) AS trip_date, COUNT(*) AS trips, '
                'COALESCE(SUM(COALESCE(final_price, estimated_price)), 0) AS gross '
                'FROM trips WHERE driver_id = %s AND actual_end_time IS NOT NULL '
                "AND status <> 'cancelled' AND actual_end_time >= %s "
                'GROUP BY DATE(actual_end_time) ORDER BY trip_date ASC',
                (driver['id'], start),
            )
            rows = cursor.fetchall()
    finally:
        cursor.close()

    by_date = {}
    for row in rows:
        by_date[row['trip_date']] = (float(row['gross'] or 0), int(row['trips'] or 0))

    gross = round(sum(value[0] for value in by_date.values()), 2)
    total_trips = sum(value[1] for value in by_date.values())
    commission = min(max(Config.COMMISSION_PERCENT, 0.0), 100.0) / 100.0
    platform_fee = round(gross * commission, 2)
    driver_earnings = round(gross - platform_fee, 2)
    avg_per_trip = round(driver_earnings / total_trips, 2) if total_trips else 0.0

    breakdown = []
    for trip_date in sorted(by_date):
        day_gross, day_trips = by_date[trip_date]
        breakdown.append(
            {
                'day': DAY_NAMES[trip_date.weekday()],
                'date': trip_date,
                'earnings': round(day_gross * (1 - commission), 2),
                'trips': day_trips,
            }
        )

    return success_json(
        {
            'period': period,
            'gross_earnings': gross,
            'platform_fee': platform_fee,
            'driver_earnings': driver_earnings,
            'total_trips': total_trips,
            'avg_per_trip': avg_per_trip,
            'daily_breakdown': breakdown,
        },
        200,
    )


@driver_bp.route('/stats', methods=['GET'])
@require_auth
def driver_stats():
    cursor = g.db.cursor()
    try:
        driver = _driver_for_user(cursor, g.user['id'])
        total_earnings = 0.0
        completed_trips = 0
        if driver is not None:
            cursor.execute(
                "SELECT COUNT(*) AS total FROM trips WHERE driver_id = %s AND status = 'completed'",
                (driver['id'],),
            )
            completed_trips = int(cursor.fetchone()['total'] or 0)
            cursor.execute(
                'SELECT COALESCE(SUM(COALESCE(final_price, estimated_price)), 0) AS gross '
                'FROM trips WHERE driver_id = %s AND actual_end_time IS NOT NULL '
                "AND status <> 'cancelled'",
                (driver['id'],),
            )
            gross = float(cursor.fetchone()['gross'] or 0)
            total_earnings = round(gross * (1 - min(max(Config.COMMISSION_PERCENT, 0.0), 100.0) / 100.0), 2)
    finally:
        cursor.close()

    if driver is None:
        return success_json(
            {
                'total_trips': 0,
                'avg_rating': 5.0,
                'acceptance_rate': 100.0,
                'cancellation_rate': 0.0,
                'total_earnings': 0.0,
            },
            200,
        )

    return success_json(
        {
            'total_trips': max(completed_trips, int(driver['total_trips'] or 0)),
            'avg_rating': float(driver['rating']) if driver['rating'] is not None else 5.0,
            'acceptance_rate': (
                float(driver['acceptance_rate']) if driver['acceptance_rate'] is not None else 100.0
            ),
            'cancellation_rate': (
                float(driver['cancellation_rate']) if driver['cancellation_rate'] is not None else 0.0
            ),
            'total_earnings': total_earnings,
        },
        200,
    )


@driver_bp.route('/scheduled-trips', methods=['GET'])
@require_auth
def get_scheduled_trips():
    return success_json({'trips': []}, 200)
