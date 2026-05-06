import logging
import math
import threading
import time

import requests
from flask import Blueprint, g, request

from config import Config
from utils.helpers import (
    ApiError,
    calculate_distance,
    create_notification,
    error_json,
    generate_trip_id,
    json_body,
    require_auth,
    success_json,
)

logger = logging.getLogger(__name__)

trips_bp = Blueprint('trips', __name__)

VALID_VEHICLE_TYPES = tuple(Config.VALID_VEHICLE_TYPES) or ('economy', 'comfort', 'premium')
VALID_PAYMENT_METHODS = tuple(Config.VALID_PAYMENT_METHODS) or ('cash', 'card', 'wallet')
RATING_STATUSES = ('waiting_for_rating', 'completed')


def _decode_polyline(encoded):
    points = []
    index = 0
    latitude = 0
    longitude = 0
    length = len(encoded)
    while index < length:
        result = 0
        shift = 0
        while True:
            if index >= length:
                return points
            byte = ord(encoded[index]) - 63
            index += 1
            result |= (byte & 0x1f) << shift
            shift += 5
            if byte < 0x20:
                break
        latitude += ~(result >> 1) if result & 1 else result >> 1
        result = 0
        shift = 0
        while True:
            if index >= length:
                return points
            byte = ord(encoded[index]) - 63
            index += 1
            result |= (byte & 0x1f) << shift
            shift += 5
            if byte < 0x20:
                break
        longitude += ~(result >> 1) if result & 1 else result >> 1
        points.append([latitude / 100000.0, longitude / 100000.0])
    return points


class RouteService:
    def __init__(self):
        self.osrm_url = Config.OSRM_BASE_URL
        self.cache_ttl = Config.ROUTE_CACHE_TTL_SECONDS
        self.max_cache_entries = Config.ROUTE_CACHE_MAX_ENTRIES
        self._cache = {}
        self._lock = threading.Lock()

    def calculate_distance_haversine(self, lat1, lng1, lat2, lng2):
        return calculate_distance(lat1, lng1, lat2, lng2)

    def calculate_route_sync(self, origin_lat, origin_lng, dest_lat, dest_lng):
        cache_key = str(origin_lat) + ',' + str(origin_lng) + '|' + str(dest_lat) + ',' + str(dest_lng)
        cached = self._cache_get(cache_key)
        if cached is not None:
            return cached
        route_data = self._fetch_osrm_route(origin_lat, origin_lng, dest_lat, dest_lng)
        if route_data is None:
            route_data = self._calculate_direct_route(origin_lat, origin_lng, dest_lat, dest_lng)
        self._cache_set(cache_key, route_data)
        return route_data

    def _cache_get(self, key):
        with self._lock:
            entry = self._cache.get(key)
            if entry is None:
                return None
            if time.monotonic() - entry[0] >= self.cache_ttl:
                self._cache.pop(key, None)
                return None
            return entry[1]

    def _cache_set(self, key, value):
        with self._lock:
            if len(self._cache) >= self.max_cache_entries:
                self._cache.clear()
            self._cache[key] = (time.monotonic(), value)

    def _fetch_osrm_route(self, origin_lat, origin_lng, dest_lat, dest_lng):
        try:
            url = (
                self.osrm_url + '/' + str(origin_lng) + ',' + str(origin_lat)
                + ';' + str(dest_lng) + ',' + str(dest_lat)
            )
            params = {'overview': 'full', 'steps': 'false', 'geometries': 'polyline'}
            headers = {'User-Agent': 'AvitBackend/' + Config.APP_VERSION}
            response = requests.get(
                url,
                params=params,
                headers=headers,
                timeout=Config.ROUTING_TIMEOUT_SECONDS,
            )
            if response.status_code != 200:
                logger.warning('OSRM respondió con estado %s', response.status_code)
                return None
            data = response.json()
            if not isinstance(data, dict) or data.get('code') != 'Ok':
                return None
            routes = data.get('routes')
            if not isinstance(routes, list) or not routes:
                return None
            route = routes[0]
            distance_meters = float(route.get('distance') or 0)
            duration_seconds = float(route.get('duration') or 0)
            encoded = route.get('geometry') or ''
            geometry = _decode_polyline(encoded) if encoded else []
            if not geometry:
                geometry = [[origin_lat, origin_lng], [dest_lat, dest_lng]]
            return {
                'success': True,
                'distance_km': round(distance_meters / 1000, 2),
                'duration_min': round(duration_seconds / 60, 2),
                'distance_meters': distance_meters,
                'duration_seconds': duration_seconds,
                'geometry': geometry,
                'polyline': encoded or None,
                'source': 'osrm',
                'is_estimate': False,
            }
        except (requests.RequestException, ValueError, TypeError, KeyError) as error:
            logger.warning('No se pudo obtener la ruta de OSRM: %s', error)
            return None

    def _calculate_direct_route(self, origin_lat, origin_lng, dest_lat, dest_lng):
        direct_distance = self.calculate_distance_haversine(origin_lat, origin_lng, dest_lat, dest_lng)
        average_speed = Config.AVERAGE_SPEED_KMH
        duration_minutes = (direct_distance / average_speed) * 60
        route_factor = 1.25
        adjusted_distance = direct_distance * route_factor
        adjusted_duration = duration_minutes * route_factor
        geometry = self._generate_intermediate_points(
            origin_lat,
            origin_lng,
            dest_lat,
            dest_lng,
            num_points=30,
        )
        return {
            'success': True,
            'distance_km': round(adjusted_distance, 2),
            'duration_min': round(adjusted_duration, 2),
            'distance_meters': round(adjusted_distance * 1000, 2),
            'duration_seconds': round(adjusted_duration * 60, 2),
            'geometry': geometry,
            'polyline': None,
            'source': 'direct',
            'is_estimate': True,
        }

    def _generate_intermediate_points(self, lat1, lng1, lat2, lng2, num_points=30):
        points = []
        for index in range(num_points + 1):
            progress = index / num_points
            latitude = lat1 + (lat2 - lat1) * progress
            longitude = lng1 + (lng2 - lng1) * progress
            if 0 < progress < 1:
                curve = math.sin(progress * math.pi) * 0.002
                latitude += curve * (1 if progress < 0.5 else -1)
                longitude += curve * 0.5
            points.append([latitude, longitude])
        return points

    def service_pricing(self):
        return {
            'economy': {
                'base': Config.PRICE_ECONOMY_BASE,
                'per_km': Config.PRICE_ECONOMY_KM,
                'per_min': Config.PRICE_ECONOMY_MIN_RATE,
                'min': Config.PRICE_ECONOMY_MIN,
            },
            'comfort': {
                'base': Config.PRICE_COMFORT_BASE,
                'per_km': Config.PRICE_COMFORT_KM,
                'per_min': Config.PRICE_COMFORT_MIN_RATE,
                'min': Config.PRICE_COMFORT_MIN,
            },
            'premium': {
                'base': Config.PRICE_PREMIUM_BASE,
                'per_km': Config.PRICE_PREMIUM_KM,
                'per_min': Config.PRICE_PREMIUM_MIN_RATE,
                'min': Config.PRICE_PREMIUM_MIN,
            },
        }

    def estimate_price(self, distance_km, duration_min, vehicle_type='economy', surge_multiplier=1.0):
        service_pricing = self.service_pricing()
        pricing = service_pricing.get(vehicle_type, service_pricing['economy'])
        if not Config.SURGE_ENABLED:
            surge_multiplier = 1.0
        surge_multiplier = min(max(1.0, float(surge_multiplier or 1.0)), Config.MAX_SURGE_MULTIPLIER)
        decimals = max(0, Config.PRICE_ROUND_DECIMALS)
        commission = min(max(Config.COMMISSION_PERCENT, 0.0), 100.0) / 100.0
        price = (
            pricing['base']
            + (distance_km * pricing['per_km'])
            + (duration_min * pricing['per_min'])
        ) * surge_multiplier
        final_price = max(price, pricing['min'])
        return {
            'base_fare': round(pricing['base'], decimals),
            'distance_fare': round(distance_km * pricing['per_km'], decimals),
            'time_fare': round(duration_min * pricing['per_min'], decimals),
            'surge_multiplier': surge_multiplier,
            'subtotal': round(price, decimals),
            'total': round(final_price, decimals),
            'min_fare': pricing['min'],
            'currency': Config.CURRENCY,
            'driver_earnings': round(final_price * (1 - commission), decimals),
            'platform_fee': round(final_price * commission, decimals),
        }


route_service = RouteService()


def _coordinate(value, label):
    try:
        number = float(value)
    except (TypeError, ValueError):
        raise ApiError(label + ' inválida', 400)
    if not math.isfinite(number):
        raise ApiError(label + ' inválida', 400)
    return number


def _validate_point(latitude, longitude, label):
    if not -90 <= latitude <= 90:
        raise ApiError('La latitud de ' + label + ' debe estar entre -90 y 90', 400)
    if not -180 <= longitude <= 180:
        raise ApiError('La longitud de ' + label + ' debe estar entre -180 y 180', 400)


def _driver_id_for_user(cursor, user_id):
    cursor.execute('SELECT id FROM drivers WHERE user_id = %s', (user_id,))
    row = cursor.fetchone()
    return row['id'] if row is not None else None


def _passenger_trip_payload(row):
    driver_data = None
    if row['driver_id'] is not None and row['driver_name']:
        driver_data = {
            'id': str(row['driver_table_id']) if row['driver_table_id'] is not None else None,
            'name': row['driver_name'],
            'phone': row['driver_phone'] or '',
            'rating': (
                float(row['driver_avg_rating']) if row['driver_avg_rating'] is not None else 5.0
            ),
            'vehicle': {
                'make': row['vehicle_make'] or '',
                'model': row['vehicle_model'] or '',
                'plate': row['vehicle_plate'] or '',
                'color': row['vehicle_color'] or '',
            },
        }
        if row['driver_lat'] is not None and row['driver_lng'] is not None:
            driver_data['location'] = {
                'lat': float(row['driver_lat']),
                'lng': float(row['driver_lng']),
            }
            driver_data['eta'] = 5
        if row['pagomovil_phone'] or row['pagomovil_ci'] or row['pagomovil_bank']:
            driver_data['pagomovil'] = {
                'phone': row['pagomovil_phone'] or '',
                'ci': row['pagomovil_ci'] or '',
                'bank': row['pagomovil_bank'] or '',
            }
    price = float(row['estimated_price'] or 0)
    distance = float(row['estimated_distance'] or 0)
    return {
        'id': row['id'],
        'trip_id': row['id'],
        'status': row['status'],
        'origin': {
            'lat': float(row['origin_lat']),
            'lng': float(row['origin_lng']),
            'address': row['origin_address'],
        },
        'destination': {
            'lat': float(row['dest_lat']),
            'lng': float(row['dest_lng']),
            'address': row['dest_address'],
        },
        'origin_address': row['origin_address'],
        'destination_address': row['dest_address'],
        'driver': driver_data,
        'price': price,
        'estimated_price': price,
        'distance_km': distance,
        'estimated_distance': distance,
        'duration_minutes': int(row['estimated_duration'] or 0),
        'estimated_duration': int(row['estimated_duration'] or 0),
        'created_at': row['created_at'],
        'payment_method': row['payment_method'] or 'cash',
        'vehicle_type': row['vehicle_type'] or 'economy',
        'passenger_payment_confirmed': bool(row['passenger_payment_confirmed']),
        'driver_payment_confirmed': bool(row['driver_payment_confirmed']),
        'passenger_rated': row['passenger_rating'] is not None,
        'driver_rated': row['driver_rating'] is not None,
    }


@trips_bp.route('/calculate-route', methods=['POST'])
@require_auth
def calculate_route():
    data = json_body(required=True)
    origin_lat = data.get('origin_lat')
    origin_lng = data.get('origin_lng')
    dest_lat = data.get('dest_lat')
    dest_lng = data.get('dest_lng')
    if origin_lat is None or origin_lng is None:
        origin = data.get('origin') or {}
        origin_lat = origin.get('lat')
        origin_lng = origin.get('lng')
    if dest_lat is None or dest_lng is None:
        destination = data.get('destination') or {}
        dest_lat = destination.get('lat')
        dest_lng = destination.get('lng')
    if origin_lat is None or origin_lng is None:
        raise ApiError('Coordenadas de origen inválidas', 400)
    if dest_lat is None or dest_lng is None:
        raise ApiError('Coordenadas de destino inválidas', 400)

    origin_lat = _coordinate(origin_lat, 'Coordenada de origen')
    origin_lng = _coordinate(origin_lng, 'Coordenada de origen')
    dest_lat = _coordinate(dest_lat, 'Coordenada de destino')
    dest_lng = _coordinate(dest_lng, 'Coordenada de destino')
    _validate_point(origin_lat, origin_lng, 'origen')
    _validate_point(dest_lat, dest_lng, 'destino')

    vehicle_type = data.get('vehicle_type') or 'economy'
    if vehicle_type not in VALID_VEHICLE_TYPES:
        vehicle_type = 'economy'
    route_info = route_service.calculate_route_sync(origin_lat, origin_lng, dest_lat, dest_lng)
    price_info = route_service.estimate_price(
        route_info['distance_km'],
        route_info['duration_min'],
        vehicle_type,
    )
    return success_json(
        {
            'distance_km': route_info['distance_km'],
            'duration_minutes': route_info['duration_min'],
            'price_estimate': price_info['total'],
            'base_price': price_info['base_fare'],
            'surge_multiplier': price_info['surge_multiplier'],
            'surge_applied': price_info['surge_multiplier'] > 1,
            'geometry': route_info.get('geometry', []),
            'polyline': route_info.get('polyline'),
            'source': route_info.get('source', 'desconocida'),
            'currency': Config.CURRENCY,
            'is_estimate': route_info.get('is_estimate', True),
        },
        200,
    )


@trips_bp.route('/calculate-route/direct', methods=['POST'])
@require_auth
def calculate_direct_distance():
    data = json_body(required=True)
    origin = data.get('origin') or {}
    destination = data.get('destination') or {}
    origin_lat = _coordinate(origin.get('lat'), 'Coordenada de origen')
    origin_lng = _coordinate(origin.get('lng'), 'Coordenada de origen')
    dest_lat = _coordinate(destination.get('lat'), 'Coordenada de destino')
    dest_lng = _coordinate(destination.get('lng'), 'Coordenada de destino')
    _validate_point(origin_lat, origin_lng, 'origen')
    _validate_point(dest_lat, dest_lng, 'destino')
    vehicle_type = data.get('vehicle_type') or 'economy'
    if vehicle_type not in VALID_VEHICLE_TYPES:
        vehicle_type = 'economy'
    distance = route_service.calculate_distance_haversine(origin_lat, origin_lng, dest_lat, dest_lng)
    duration = (distance / 30) * 60
    price_info = route_service.estimate_price(distance, duration, vehicle_type)
    geometry = route_service._generate_intermediate_points(
        origin_lat,
        origin_lng,
        dest_lat,
        dest_lng,
        num_points=20,
    )
    return success_json(
        {
            'distance_km': round(distance, 2),
            'duration_minutes': round(duration, 1),
            'geometry': [[point[0], point[1]] for point in geometry],
            'pricing': price_info,
        },
        200,
    )


@trips_bp.route('/trip/<trip_id>/route', methods=['GET'])
@require_auth
def get_trip_route(trip_id):
    cursor = g.db.cursor()
    try:
        cursor.execute(
            'SELECT origin_lat, origin_lng, dest_lat, dest_lng, '
            'estimated_distance, estimated_duration '
            'FROM trips WHERE id = %s AND (passenger_id = %s OR driver_id IN '
            '(SELECT id FROM drivers WHERE user_id = %s))',
            (trip_id, g.user['id'], g.user['id']),
        )
        trip = cursor.fetchone()
    finally:
        cursor.close()
    if trip is None:
        raise ApiError('Viaje no encontrado', 404)
    route_info = route_service.calculate_route_sync(
        float(trip['origin_lat']),
        float(trip['origin_lng']),
        float(trip['dest_lat']),
        float(trip['dest_lng']),
    )
    return success_json(
        {
            'origin': {'lat': float(trip['origin_lat']), 'lng': float(trip['origin_lng'])},
            'destination': {'lat': float(trip['dest_lat']), 'lng': float(trip['dest_lng'])},
            'distance_km': route_info.get('distance_km', float(trip['estimated_distance'] or 0)),
            'duration_minutes': route_info.get('duration_min', float(trip['estimated_duration'] or 0)),
            'geometry': route_info.get('geometry', []),
        },
        200,
    )


@trips_bp.route('/request', methods=['POST'])
@require_auth
def request_trip():
    data = json_body(required=True)
    required_fields = (
        'origin_lat',
        'origin_lng',
        'dest_lat',
        'dest_lng',
        'origin_address',
        'dest_address',
    )
    for field in required_fields:
        if data.get(field) is None:
            raise ApiError('Campo requerido: ' + field, 400)

    origin_address = data.get('origin_address')
    dest_address = data.get('dest_address')
    if not isinstance(origin_address, str) or not origin_address.strip():
        raise ApiError('La dirección de origen es inválida', 400)
    if not isinstance(dest_address, str) or not dest_address.strip():
        raise ApiError('La dirección de destino es inválida', 400)
    if len(origin_address.strip()) > 500 or len(dest_address.strip()) > 500:
        raise ApiError('Las direcciones no pueden superar los 500 caracteres', 400)

    origin_lat = _coordinate(data.get('origin_lat'), 'Coordenada de origen')
    origin_lng = _coordinate(data.get('origin_lng'), 'Coordenada de origen')
    dest_lat = _coordinate(data.get('dest_lat'), 'Coordenada de destino')
    dest_lng = _coordinate(data.get('dest_lng'), 'Coordenada de destino')
    _validate_point(origin_lat, origin_lng, 'origen')
    _validate_point(dest_lat, dest_lng, 'destino')
    if origin_lat == dest_lat and origin_lng == dest_lng:
        raise ApiError('El origen y el destino no pueden ser el mismo lugar', 400)

    vehicle_type = data.get('vehicle_type') or 'economy'
    if vehicle_type not in VALID_VEHICLE_TYPES:
        raise ApiError('El tipo de vehículo es inválido', 400)
    payment_method = data.get('payment_method') or 'cash'
    if payment_method not in VALID_PAYMENT_METHODS:
        raise ApiError('El método de pago es inválido', 400)

    cursor = g.db.cursor()
    try:
        cursor.execute(
            "SELECT id, status FROM trips WHERE passenger_id = %s "
            "AND status NOT IN ('completed', 'cancelled') ORDER BY created_at DESC LIMIT 1",
            (g.user['id'],),
        )
        existing_trip = cursor.fetchone()
        if existing_trip is not None:
            return error_json(
                'Ya tienes un viaje activo. Completa o cancela el viaje actual antes de solicitar otro.',
                409,
                data={'trip_id': existing_trip['id'], 'status': existing_trip['status']},
            )

        route_info = route_service.calculate_route_sync(
            origin_lat,
            origin_lng,
            dest_lat,
            dest_lng,
        )
        price_info = route_service.estimate_price(
            route_info['distance_km'],
            route_info['duration_min'],
            vehicle_type,
        )
        trip_id = generate_trip_id()
        cursor.execute(
            'INSERT INTO trips '
            '(id, passenger_id, origin_lat, origin_lng, dest_lat, dest_lng, origin_address, '
            'dest_address, vehicle_type, payment_method, estimated_price, estimated_distance, '
            "estimated_duration, status) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, 'searching')",
            (
                trip_id,
                g.user['id'],
                origin_lat,
                origin_lng,
                dest_lat,
                dest_lng,
                origin_address.strip(),
                dest_address.strip(),
                vehicle_type,
                payment_method,
                price_info['total'],
                route_info['distance_km'],
                int(round(route_info['duration_min'])),
            ),
        )
        g.db.commit()
    finally:
        cursor.close()

    return success_json(
        {
            'trip_id': trip_id,
            'status': 'searching',
            'estimated_price': price_info['total'],
            'estimated_distance': route_info['distance_km'],
            'estimated_duration': int(round(route_info['duration_min'])),
        },
        201,
    )


@trips_bp.route('/current', methods=['GET'])
@require_auth
def current_trip():
    cursor = g.db.cursor()
    try:
        cursor.execute(
            'SELECT t.*, d.id AS driver_table_id, d.rating AS driver_avg_rating, '
            'd.current_lat AS driver_lat, d.current_lng AS driver_lng, '
            'd.vehicle_make, d.vehicle_model, d.vehicle_plate, d.vehicle_color, '
            'd.pagomovil_phone, d.pagomovil_ci, d.pagomovil_bank, '
            'u_driver.full_name AS driver_name, u_driver.phone_number AS driver_phone '
            'FROM trips t LEFT JOIN drivers d ON t.driver_id = d.id '
            'LEFT JOIN users u_driver ON d.user_id = u_driver.id '
            "WHERE t.passenger_id = %s AND t.status NOT IN ('completed', 'cancelled') "
            "AND NOT (t.status = 'waiting_for_rating' AND t.passenger_rating IS NOT NULL) "
            'ORDER BY t.created_at DESC LIMIT 1',
            (g.user['id'],),
        )
        row = cursor.fetchone()
    finally:
        cursor.close()
    if row is None:
        return success_json(None, 200)
    return success_json(_passenger_trip_payload(row), 200)


@trips_bp.route('/history', methods=['GET'])
@require_auth
def passenger_history():
    skip = request.args.get('skip', type=int) or 0
    limit = request.args.get('limit', type=int) or 20
    skip = max(0, skip)
    limit = min(max(1, limit), 100)
    status = (request.args.get('status') or '').strip()

    filters = 't.passenger_id = %s'
    params = [g.user['id']]
    if status:
        filters += ' AND t.status = %s'
        params.append(status)

    cursor = g.db.cursor()
    try:
        cursor.execute('SELECT COUNT(*) AS total FROM trips t WHERE ' + filters, params)
        total = int(cursor.fetchone()['total'] or 0)
        cursor.execute(
            'SELECT t.*, u_driver.full_name AS driver_name, d.vehicle_make, '
            'd.vehicle_model, d.vehicle_plate '
            'FROM trips t LEFT JOIN drivers d ON t.driver_id = d.id '
            'LEFT JOIN users u_driver ON d.user_id = u_driver.id '
            'WHERE ' + filters + ' ORDER BY t.created_at DESC LIMIT %s OFFSET %s',
            params + [limit, skip],
        )
        rows = cursor.fetchall()
    finally:
        cursor.close()

    trips = []
    for row in rows:
        price = row['final_price'] if row['final_price'] is not None else row['estimated_price']
        vehicle = ''
        if row['vehicle_make'] or row['vehicle_model']:
            vehicle = ((row['vehicle_make'] or '') + ' ' + (row['vehicle_model'] or '')).strip()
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
                'vehicle_type': row['vehicle_type'] or 'economy',
                'payment_method': row['payment_method'] or 'cash',
                'driver': {
                    'name': row['driver_name'] or '',
                    'vehicle': vehicle,
                },
            }
        )
    return success_json({'trips': trips, 'total': total}, 200)


@trips_bp.route('/<trip_id>/cancel', methods=['POST'])
@require_auth
def cancel_trip(trip_id):
    data = json_body(required=False)
    reason = data.get('reason') or 'Cancelado por el pasajero'
    if not isinstance(reason, str):
        raise ApiError('El motivo de cancelación es inválido', 400)
    reason = reason.strip()[:500] or 'Cancelado por el pasajero'

    cursor = g.db.cursor()
    try:
        cursor.execute(
            "UPDATE trips SET status = 'cancelled', cancelled_by = 'passenger', "
            'cancellation_reason = %s, cancelled_at = NOW() '
            'WHERE id = %s AND passenger_id = %s '
            "AND status IN ('searching', 'driver_assigned', 'driver_arriving')",
            (reason, trip_id, g.user['id']),
        )
        if cursor.rowcount == 0:
            g.db.rollback()
            cursor.execute('SELECT passenger_id FROM trips WHERE id = %s', (trip_id,))
            trip = cursor.fetchone()
            if trip is None or trip['passenger_id'] != g.user['id']:
                raise ApiError('Viaje no encontrado', 404)
            raise ApiError('El viaje ya no se puede cancelar', 409)
        cursor.execute('SELECT driver_id FROM trips WHERE id = %s', (trip_id,))
        closed = cursor.fetchone()
        if closed and closed['driver_id'] is not None:
            cursor.execute('SELECT user_id FROM drivers WHERE id = %s', (closed['driver_id'],))
            driver_user = cursor.fetchone()
            create_notification(
                cursor,
                driver_user['user_id'] if driver_user else None,
                'Viaje cancelado',
                'El pasajero canceló el viaje.',
                'trip_cancelled',
                trip_id,
            )
        g.db.commit()
    finally:
        cursor.close()
    return success_json({'message': 'Viaje cancelado', 'trip_id': trip_id, 'status': 'cancelled'}, 200)


@trips_bp.route('/<trip_id>/rate', methods=['POST'])
@require_auth
def rate_trip(trip_id):
    data = json_body(required=True)
    rating_value = data.get('rating')
    if isinstance(rating_value, bool):
        raise ApiError('La calificación debe estar entre 1 y 5', 400)
    try:
        rating = int(rating_value)
        numeric_rating = float(rating_value)
    except (TypeError, ValueError):
        raise ApiError('La calificación debe estar entre 1 y 5', 400)
    if numeric_rating != rating or rating < 1 or rating > 5:
        raise ApiError('La calificación debe estar entre 1 y 5', 400)
    comment = data.get('comment')
    if comment is not None and not isinstance(comment, str):
        raise ApiError('El comentario es inválido', 400)
    if isinstance(comment, str) and len(comment) > 1000:
        raise ApiError('El comentario no puede superar los 1000 caracteres', 400)

    cursor = g.db.cursor()
    try:
        cursor.execute('SELECT * FROM trips WHERE id = %s', (trip_id,))
        trip = cursor.fetchone()
        if trip is None:
            raise ApiError('Viaje no encontrado', 404)
        driver_table_id = _driver_id_for_user(cursor, g.user['id'])
        if trip['passenger_id'] == g.user['id']:
            role = 'passenger'
        elif driver_table_id is not None and trip['driver_id'] == driver_table_id:
            role = 'driver'
        else:
            raise ApiError('No tienes permiso para calificar este viaje', 403)
        if trip['status'] not in RATING_STATUSES:
            raise ApiError('El viaje no se puede calificar en su estado actual', 409)
        if role == 'passenger' and trip['passenger_rating'] is not None:
            raise ApiError('Ya calificaste este viaje', 409)
        if role == 'driver' and trip['driver_rating'] is not None:
            raise ApiError('Ya calificaste este viaje', 409)

        if role == 'passenger':
            cursor.execute(
                'UPDATE trips SET passenger_rating = %s, passenger_comment = %s, '
                'passenger_rated_at = NOW() WHERE id = %s AND passenger_rating IS NULL',
                (rating, comment, trip_id),
            )
        else:
            cursor.execute(
                'UPDATE trips SET driver_rating = %s, driver_comment = %s, '
                'driver_rated_at = NOW() WHERE id = %s AND driver_rating IS NULL',
                (rating, comment, trip_id),
            )
        if cursor.rowcount == 0:
            g.db.rollback()
            raise ApiError('Ya calificaste este viaje', 409)

        cursor.execute(
            'SELECT passenger_rating, driver_rating, status FROM trips WHERE id = %s',
            (trip_id,),
        )
        updated = cursor.fetchone()
        if updated is None:
            g.db.rollback()
            raise ApiError('Viaje no encontrado', 404)
        new_status = updated['status']
        if (
            updated['passenger_rating'] is not None
            and updated['driver_rating'] is not None
            and new_status != 'completed'
        ):
            cursor.execute(
                "UPDATE trips SET status = 'completed', "
                'completed_at = COALESCE(completed_at, NOW()) WHERE id = %s',
                (trip_id,),
            )
            new_status = 'completed'

        if trip['driver_id'] is not None:
            cursor.execute(
                'UPDATE drivers SET rating = (SELECT COALESCE(AVG(passenger_rating), 5.0) '
                'FROM trips WHERE driver_id = %s AND passenger_rating IS NOT NULL) WHERE id = %s',
                (trip['driver_id'], trip['driver_id']),
            )
            cursor.execute(
                'UPDATE users SET rating = (SELECT COALESCE(AVG(driver_rating), 5.0) '
                'FROM trips WHERE passenger_id = %s AND driver_rating IS NOT NULL) WHERE id = %s',
                (trip['passenger_id'], trip['passenger_id']),
            )
        g.db.commit()
    finally:
        cursor.close()

    return success_json(
        {
            'message': 'Calificación registrada',
            'trip_id': trip_id,
            'status': new_status,
            'passenger_rating': updated['passenger_rating'],
            'driver_rating': updated['driver_rating'],
        },
        200,
    )


@trips_bp.route('/passenger/trips/<trip_id>/confirm-payment', methods=['POST'])
@require_auth
def passenger_confirm_payment(trip_id):
    cursor = g.db.cursor()
    try:
        cursor.execute(
            'SELECT * FROM trips WHERE id = %s AND passenger_id = %s',
            (trip_id, g.user['id']),
        )
        trip = cursor.fetchone()
        if trip is None:
            raise ApiError('Viaje no encontrado', 404)
        if trip['status'] != 'pending_payment':
            raise ApiError('El viaje no está pendiente de pago', 409)
        cursor.execute(
            'UPDATE trips SET passenger_payment_confirmed = 1, '
            'passenger_payment_confirmed_at = NOW() WHERE id = %s',
            (trip_id,),
        )
        cursor.execute(
            'SELECT driver_payment_confirmed FROM trips WHERE id = %s',
            (trip_id,),
        )
        updated = cursor.fetchone()
        status = 'pending_payment'
        if updated is not None and updated['driver_payment_confirmed']:
            cursor.execute("UPDATE trips SET status = 'waiting_for_rating' WHERE id = %s", (trip_id,))
            status = 'waiting_for_rating'
            cursor.execute('SELECT user_id FROM drivers WHERE id = %s', (trip['driver_id'],))
            driver_user = cursor.fetchone()
            create_notification(
                cursor,
                driver_user['user_id'] if driver_user else None,
                'Pago confirmado',
                'El pasajero confirmó el pago. Califica al pasajero para cerrar el viaje.',
                'payment_confirmed',
                trip_id,
            )
        g.db.commit()
    finally:
        cursor.close()
    return success_json({'id': trip_id, 'status': status}, 200)


@trips_bp.route('/passenger/payment-info/<trip_id>', methods=['GET'])
@require_auth
def passenger_payment_info(trip_id):
    cursor = g.db.cursor()
    try:
        cursor.execute(
            'SELECT d.pagomovil_phone, d.pagomovil_ci, d.pagomovil_bank, '
            'COALESCE(t.final_price, t.estimated_price) AS amount, '
            'u.full_name AS driver_name '
            'FROM trips t JOIN drivers d ON t.driver_id = d.id '
            'JOIN users u ON d.user_id = u.id '
            'WHERE t.id = %s AND t.passenger_id = %s',
            (trip_id, g.user['id']),
        )
        payment_info = cursor.fetchone()
    finally:
        cursor.close()
    if payment_info is None:
        raise ApiError('Información de pago no disponible', 404)
    return success_json(
        {
            'pagomovil': {
                'phone': payment_info['pagomovil_phone'] or '',
                'ci': payment_info['pagomovil_ci'] or '',
                'bank': payment_info['pagomovil_bank'] or '',
            },
            'amount': float(payment_info['amount'] or 0),
            'driver_name': payment_info['driver_name'] or '',
        },
        200,
    )


@trips_bp.route('/driver/payment-info/<trip_id>', methods=['GET'])
@require_auth
def driver_payment_info(trip_id):
    cursor = g.db.cursor()
    try:
        cursor.execute(
            'SELECT d.pagomovil_phone, d.pagomovil_ci, d.pagomovil_bank, '
            'COALESCE(t.final_price, t.estimated_price) AS amount, '
            'u.full_name AS passenger_name '
            'FROM trips t JOIN drivers d ON t.driver_id = d.id '
            'JOIN users u ON t.passenger_id = u.id '
            'WHERE t.id = %s AND d.user_id = %s',
            (trip_id, g.user['id']),
        )
        payment_info = cursor.fetchone()
    finally:
        cursor.close()
    if payment_info is None:
        raise ApiError('Información de pago no disponible', 404)
    return success_json(
        {
            'pagomovil': {
                'phone': payment_info['pagomovil_phone'] or '',
                'ci': payment_info['pagomovil_ci'] or '',
                'bank': payment_info['pagomovil_bank'] or '',
            },
            'amount': float(payment_info['amount'] or 0),
            'passenger_name': payment_info['passenger_name'] or '',
        },
        200,
    )
