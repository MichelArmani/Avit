import logging
import math
import re
import threading
import time

import requests
from flask import Blueprint, request

from config import Config
from utils.helpers import ApiError, success_json

logger = logging.getLogger(__name__)

geo_bp = Blueprint('geo', __name__)

_cache = {}
_cache_lock = threading.Lock()
_throttle_lock = threading.Lock()
_last_request_at = 0.0

COUNTRY_ALIASES = {
    'venezuela': 've',
    'colombia': 'co',
    'mexico': 'mx',
    'méxico': 'mx',
    'argentina': 'ar',
    'chile': 'cl',
    'peru': 'pe',
    'perú': 'pe',
    'ecuador': 'ec',
    'panama': 'pa',
    'panamá': 'pa',
    'espana': 'es',
    'españa': 'es',
    'usa': 'us',
    'estados unidos': 'us',
}



def _cache_get(key):
    with _cache_lock:
        entry = _cache.get(key)
        if entry is None:
            return None
        if time.monotonic() >= entry[0]:
            _cache.pop(key, None)
            return None
        return entry[1]


def _cache_set(key, value):
    with _cache_lock:
        if len(_cache) >= Config.GEO_CACHE_MAX_ENTRIES:
            oldest = min(_cache, key=lambda item: _cache[item][0])
            _cache.pop(oldest, None)
        _cache[key] = (time.monotonic() + Config.GEO_CACHE_TTL_SECONDS, value)


def _throttle():
    global _last_request_at
    with _throttle_lock:
        elapsed = time.monotonic() - _last_request_at
        wait_time = Config.GEO_MIN_INTERVAL_SECONDS - elapsed
        if wait_time > 0:
            time.sleep(wait_time)
        _last_request_at = time.monotonic()


def _number(value, label):
    try:
        number = float(value)
    except (TypeError, ValueError):
        raise ApiError(label + ' inválida', 400)
    if not math.isfinite(number):
        raise ApiError(label + ' inválida', 400)
    return number


def _country_code():
    """Código ISO del país configurado, o vacío si no aplica restricción."""
    raw = (Config.COUNTRY_CODE or '').strip().lower()
    if not raw or raw in ('none', 'all', '*'):
        return ''
    return COUNTRY_ALIASES.get(raw, raw[:2])


def _language():
    return Config.LANGUAGE if hasattr(Config, 'LANGUAGE') else 'es'



def _request_json(url, params, headers=None, provider='geocodificación'):
    try:
        response = requests.get(
            url,
            params=params,
            headers=headers or {},
            timeout=Config.GEO_TIMEOUT_SECONDS,
        )
        if response.status_code != 200:
            logger.warning('%s respondió con estado %s', provider, response.status_code)
            return None
        return response.json()
    except (requests.RequestException, ValueError) as error:
        logger.warning('No se pudo consultar %s: %s', provider, error)
        return None


def _request_nominatim(path, params):
    if not Config.NOMINATIM_USER_AGENT:
        logger.error('NOMINATIM_USER_AGENT no está configurado')
        raise ApiError('El servicio de geolocalización no está configurado', 503)
    headers = {
        'User-Agent': Config.NOMINATIM_USER_AGENT,
        'Accept-Language': 'es',
    }
    _throttle()
    return _request_json(Config.NOMINATIM_BASE_URL + path, params, headers, 'Nominatim')


def _request_google(params, path='json'):
    if not Config.GOOGLE_MAPS_API_KEY:
        raise ApiError('El servicio de geolocalización no está configurado', 503)
    params = dict(params)
    params['key'] = Config.GOOGLE_MAPS_API_KEY
    if path == 'json':
        params.setdefault('language', 'es')
        return _request_json(Config.GOOGLE_GEOCODING_URL, params, None, 'Google Geocoding')
    params.setdefault('language', 'es')
    return _request_json(
        'https://maps.googleapis.com/maps/api/place/textsearch/json',
        params,
        None,
        'Google Places',
    )


def _request_mapbox(path, params):
    if not Config.MAPBOX_TOKEN:
        raise ApiError('El servicio de geolocalización no está configurado', 503)
    params = dict(params)
    params['access_token'] = Config.MAPBOX_TOKEN
    params.setdefault('language', 'es')
    return _request_json(
        'https://api.mapbox.com/geocoding/v5/mapbox.places/' + path + '.json',
        params,
        None,
        'Mapbox',
    )


def _request_locationiq(path, params):
    if not Config.LOCATIONIQ_KEY:
        raise ApiError('El servicio de geolocalización no está configurado', 503)
    params = dict(params)
    params['key'] = Config.LOCATIONIQ_KEY
    params.setdefault('accept-language', 'es')
    return _request_json(Config.LOCATIONIQ_BASE_URL + path, params, None, 'LocationIQ')



def _text_parts(result):
    display = (result.get('display_name') or '').strip()
    name = (result.get('name') or '').strip()
    parts = [part.strip() for part in display.split(',') if part.strip()]
    if not name:
        name = parts[0] if parts else display
    if name and parts and parts[0] == name:
        secondary = ', '.join(parts[1:])
    elif display and display != name:
        secondary = display
    else:
        secondary = ''
    return display or name, name, secondary


def _search_results(data):
    if not isinstance(data, list):
        return []
    results = []
    for item in data:
        if not isinstance(item, dict):
            continue
        place_id = item.get('place_id')
        try:
            latitude = float(item.get('lat'))
            longitude = float(item.get('lon', item.get('lng')))
        except (TypeError, ValueError):
            continue
        description, main_text, secondary_text = _text_parts(item)
        results.append(
            {
                'id': str(place_id) if place_id is not None else '',
                'place_id': place_id,
                'description': description,
                'main_text': main_text,
                'secondary_text': secondary_text,
                'lat': latitude,
                'lng': longitude,
            }
        )
    return results


def _google_results(data):
    results = []
    if not isinstance(data, dict):
        return results
    for item in data.get('results') or []:
        if not isinstance(item, dict):
            continue
        location = ((item.get('geometry') or {}).get('location') or {})
        try:
            latitude = float(location.get('lat'))
            longitude = float(location.get('lng'))
        except (TypeError, ValueError):
            continue
        description = (item.get('formatted_address') or item.get('name') or '').strip()
        parts = [part.strip() for part in description.split(',') if part.strip()]
        results.append(
            {
                'id': str(item.get('place_id') or ''),
                'place_id': item.get('place_id'),
                'description': description,
                'main_text': (item.get('name') or (parts[0] if parts else description)).strip(),
                'secondary_text': ', '.join(parts[1:]) if parts and parts[0] != item.get('name') else (
                    item.get('formatted_address', '') if item.get('name') else ''
                ),
                'lat': latitude,
                'lng': longitude,
            }
        )
    return results


def _mapbox_results(data):
    results = []
    if not isinstance(data, dict):
        return results
    for item in data.get('features') or []:
        if not isinstance(item, dict):
            continue
        center = item.get('center') or []
        try:
            longitude = float(center[0])
            latitude = float(center[1])
        except (TypeError, ValueError, IndexError):
            continue
        description = (item.get('place_name') or item.get('text') or '').strip()
        parts = [part.strip() for part in description.split(',') if part.strip()]
        results.append(
            {
                'id': str(item.get('id') or ''),
                'place_id': item.get('id'),
                'description': description,
                'main_text': (item.get('text') or (parts[0] if parts else description)).strip(),
                'secondary_text': ', '.join(parts[1:]),
                'lat': latitude,
                'lng': longitude,
            }
        )
    return results


def _provider_search(query, latitude, longitude):
    provider = Config.GEOCODING_PROVIDER
    country = _country_code()

    if provider == 'google':
        params = {'query': query}
        if country:
            params['components'] = 'country:' + country
        if latitude is not None and longitude is not None:
            params['location'] = str(latitude) + ',' + str(longitude)
            params['radius'] = str(int(Config.SEARCH_RADIUS_KM * 1000))
        return _google_results(_request_google(params, 'places'))

    if provider == 'mapbox':
        params = {'limit': Config.GEO_RESULT_LIMIT}
        if country:
            params['country'] = country
        if latitude is not None and longitude is not None:
            params['proximity'] = str(longitude) + ',' + str(latitude)
        from urllib.parse import quote

        return _mapbox_results(_request_mapbox(quote(query, safe=''), params))

    if provider == 'locationiq':
        params = {
            'q': query,
            'format': 'json',
            'addressdetails': 1,
            'limit': Config.GEO_RESULT_LIMIT,
        }
        if country:
            params['countrycodes'] = country
        if latitude is not None and longitude is not None:
            delta = 0.5
            params['viewbox'] = (
                str(longitude - delta) + ',' + str(latitude + delta) + ','
                + str(longitude + delta) + ',' + str(latitude - delta)
            )
            params['bounded'] = 0
        return _search_results(_request_locationiq('/search.php', params))

    params = {
        'q': query,
        'format': 'jsonv2',
        'addressdetails': 1,
        'limit': Config.GEO_RESULT_LIMIT,
    }
    if country:
        params['countrycodes'] = country
    if latitude is not None and longitude is not None:
        delta = 0.5
        params['viewbox'] = (
            str(longitude - delta) + ',' + str(latitude + delta) + ','
            + str(longitude + delta) + ',' + str(latitude - delta)
        )
        params['bounded'] = 0
    return _search_results(_request_nominatim('/search', params))


def _provider_reverse(latitude, longitude):
    provider = Config.GEOCODING_PROVIDER

    if provider == 'google':
        data = _request_google({'latlng': str(latitude) + ',' + str(longitude)})
        if not isinstance(data, dict):
            return None
        for item in data.get('results') or []:
            address = (item.get('formatted_address') or '').strip()
            if address:
                return address
        return None

    if provider == 'mapbox':
        data = _request_mapbox(str(longitude) + ',' + str(latitude), {})
        if not isinstance(data, dict):
            return None
        for item in data.get('features') or []:
            address = (item.get('place_name') or '').strip()
            if address:
                return address
        return None

    if provider == 'locationiq':
        data = _request_locationiq(
            '/reverse.php',
            {'lat': latitude, 'lon': longitude, 'format': 'json', 'zoom': 18},
        )
        if not isinstance(data, dict):
            return None
        return (data.get('display_name') or '').strip() or None

    data = _request_nominatim(
        '/reverse',
        {'lat': latitude, 'lon': longitude, 'format': 'jsonv2', 'addressdetails': 1, 'zoom': 18},
    )
    if not isinstance(data, dict):
        return None
    return (data.get('display_name') or '').strip() or None



@geo_bp.route('/config', methods=['GET'])
def geo_config():
    """Información pública del proveedor activo (sin claves)."""
    return success_json(
        {
            'provider': Config.GEOCODING_PROVIDER,
            'country': _country_code(),
            'limit': Config.GEO_RESULT_LIMIT,
            'default_center': {'lat': Config.GEO_DEFAULT_LAT, 'lng': Config.GEO_DEFAULT_LNG},
        },
        200,
    )


@geo_bp.route('/search', methods=['GET'])
def search_places():
    query = (request.args.get('q') or '').strip()
    if len(query) < 2:
        raise ApiError('El término de búsqueda es demasiado corto', 400)

    latitude = None
    longitude = None
    lat_arg = request.args.get('lat')
    lng_arg = request.args.get('lng')
    if lat_arg is not None and lng_arg is not None:
        latitude = _number(lat_arg, 'Latitud')
        longitude = _number(lng_arg, 'Longitud')
        if not -90 <= latitude <= 90:
            raise ApiError('La latitud debe estar entre -90 y 90', 400)
        if not -180 <= longitude <= 180:
            raise ApiError('La longitud debe estar entre -180 y 180', 400)

    cache_key = (
        'search|' + Config.GEOCODING_PROVIDER + '|' + query.casefold() + '|'
        + (str(round(latitude, 3)) if latitude is not None else 'na') + '|'
        + (str(round(longitude, 3)) if longitude is not None else 'na')
    )
    cached = _cache_get(cache_key)
    if cached is not None:
        return success_json({'results': cached}, 200)

    results = _provider_search(query, latitude, longitude)
    _cache_set(cache_key, results)
    return success_json({'results': results}, 200)


@geo_bp.route('/reverse', methods=['GET'])
def reverse_geocode():
    latitude = _number(request.args.get('lat'), 'Latitud')
    longitude = _number(request.args.get('lng'), 'Longitud')
    if not -90 <= latitude <= 90:
        raise ApiError('La latitud debe estar entre -90 y 90', 400)
    if not -180 <= longitude <= 180:
        raise ApiError('La longitud debe estar entre -180 y 180', 400)

    cache_key = 'reverse|' + Config.GEOCODING_PROVIDER + '|' + format(latitude, '.5f') + '|' + format(longitude, '.5f')
    cached = _cache_get(cache_key)
    if cached is not None:
        return success_json(cached, 200)

    address = _provider_reverse(latitude, longitude)
    if not address:
        raise ApiError('Dirección no encontrada', 404)
    payload = {'address': address, 'lat': latitude, 'lng': longitude}
    _cache_set(cache_key, payload)
    return success_json(payload, 200)
