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