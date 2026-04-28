import json
import re
from datetime import date, datetime

from config import Config

VALID_BANKS = tuple(Config.VALID_BANKS)

PAGOMOVIL_PHONE_PATTERN = re.compile(r'^(0412|0414|0416|0424|0426|0410|0420)\d{7}$')
CI_PATTERN = re.compile(r'^[VEJPG]\d{6,8}$', re.IGNORECASE)
EMAIL_PATTERN = re.compile(r'^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$')
CODE_PATTERN = re.compile(r'^\d{6}$')
PLATE_PATTERN = re.compile(r'^[A-Za-z0-9\-]{3,20}$')


def validate_full_name(value):
    if not isinstance(value, str):
        return 'El nombre completo es obligatorio'
    stripped = value.strip()
    if len(stripped) < 2:
        return 'El nombre completo debe tener al menos 2 caracteres'
    if len(stripped) > 100:
        return 'El nombre completo no puede superar los 100 caracteres'
    return None


def validate_email(value):
    if value is None:
        return None
    if not isinstance(value, str):
        return 'El correo electrónico es inválido'
    stripped = value.strip()
    if not stripped:
        return None
    if len(stripped) > 100 or not EMAIL_PATTERN.match(stripped):
        return 'El correo electrónico es inválido'
    return None


def validate_password(value):
    minimum = max(4, Config.PASSWORD_MIN_LENGTH)
    maximum = max(minimum, Config.PASSWORD_MAX_LENGTH)
    if not isinstance(value, str):
        return 'La contraseña es obligatoria'
    if len(value) < minimum:
        return 'La contraseña debe tener al menos ' + str(minimum) + ' caracteres'
    if len(value) > maximum:
        return 'La contraseña no puede superar los ' + str(maximum) + ' caracteres'
    if Config.PASSWORD_REQUIRE_UPPERCASE and not re.search(r'[A-ZÁÉÍÓÚÑ]', value):
        return 'La contraseña debe incluir al menos una letra mayúscula'
    if Config.PASSWORD_REQUIRE_LOWERCASE and not re.search(r'[a-záéíóúñ]', value):
        return 'La contraseña debe incluir al menos una letra minúscula'
    if Config.PASSWORD_REQUIRE_DIGIT and not re.search(r'\d', value):
        return 'La contraseña debe incluir al menos un número'
    if Config.PASSWORD_REQUIRE_SYMBOL and not re.search(r'[^A-Za-z0-9]', value):
        return 'La contraseña debe incluir al menos un símbolo'
    return None


def validate_profile_image(value):
    if value is None:
        return None
    if not isinstance(value, str):
        return 'La imagen de perfil es inválida'
    stripped = value.strip()
    if len(stripped) > 500:
        return 'La imagen de perfil no puede superar los 500 caracteres'
    if not stripped:
        return None
    if stripped.startswith('data:image/'):
        return None
    if not stripped.startswith(('http://', 'https://')):
        return 'La imagen de perfil debe ser una URL válida'
    return None


def validate_fav_places(value):
    if value is None:
        return None, None
    if isinstance(value, list):
        places = value
    elif isinstance(value, str):
        stripped = value.strip()
        if not stripped:
            return None, None
        try:
            places = json.loads(stripped)
        except (TypeError, ValueError):
            return None, 'El formato de los lugares favoritos es inválido'
    else:
        return None, 'El formato de los lugares favoritos es inválido'
    if not isinstance(places, list):
        return None, 'Los lugares favoritos deben ser una lista JSON'
    limit = max(1, Config.MAX_FAVORITE_PLACES)
    if len(places) > limit:
        return None, 'Solo se permiten hasta ' + str(limit) + ' lugares favoritos'
    serialized = json.dumps(places, ensure_ascii=False)
    if len(serialized) > 20000:
        return None, 'Los lugares favoritos superan el tamaño permitido'
    return serialized, None


def validate_code(value):
    if not isinstance(value, str) or not CODE_PATTERN.match(value.strip()):
        return 'El código de verificación debe tener 6 dígitos'
    return None


def _clean_text(data, field, minimum, maximum, label, errors):
    value = data.get(field)
    if value is None:
        errors.append('El campo ' + label + ' es obligatorio')
        return None
    if not isinstance(value, str):
        errors.append('El campo ' + label + ' es inválido')
        return None
    stripped = value.strip()
    if len(stripped) < minimum or len(stripped) > maximum:
        errors.append(
            'El campo ' + label + ' debe tener entre ' + str(minimum) + ' y ' + str(maximum) + ' caracteres'
        )
        return None
    return stripped


def _clean_pagomovil_phone(value):
    if not isinstance(value, str):
        return None
    stripped = re.sub(r'[\s\-]', '', value.strip())
    if not PAGOMOVIL_PHONE_PATTERN.match(stripped):
        return None
    return stripped


def _clean_ci(value):
    if not isinstance(value, str):
        return None
    stripped = value.strip().upper()
    if not CI_PATTERN.match(stripped):
        return None
    return stripped


def validate_license_expiry(value):
    if not isinstance(value, str):
        return None
    try:
        parsed = datetime.strptime(value.strip(), '%Y-%m-%d').date()
    except (TypeError, ValueError):
        return None
    if parsed < date.today():
        return 'vencida'
    return parsed


def validate_vehicle_year(value):
    try:
        year = int(value)
    except (TypeError, ValueError):
        return None
    if year < 1980 or year > date.today().year + 1:
        return None
    return year


def validate_driver_payload(data, partial=False):
    errors = []
    cleaned = {}

    text_fields = (
        ('license_number', 3, 50, 'número de licencia'),
        ('vehicle_make', 2, 50, 'marca del vehículo'),
        ('vehicle_model', 2, 50, 'modelo del vehículo'),
        ('vehicle_color', 2, 30, 'color del vehículo'),
    )

    for field, minimum, maximum, label in text_fields:
        if partial and field not in data:
            continue
        value = _clean_text(data, field, minimum, maximum, label, errors)
        if value is not None and field == 'license_number':
            cleaned[field] = value.upper()
        elif value is not None:
            cleaned[field] = value

    if not partial or 'license_expiry' in data:
        expiry = validate_license_expiry(data.get('license_expiry'))
        if expiry == 'vencida':
            errors.append('La licencia de conducir está vencida')
        elif expiry is None:
            errors.append('La fecha de vencimiento de la licencia es inválida, use el formato YYYY-MM-DD')
        else:
            cleaned['license_expiry'] = expiry.isoformat()

    if not partial or 'vehicle_year' in data:
        year = validate_vehicle_year(data.get('vehicle_year'))
        if year is None:
            errors.append(
                'El año del vehículo debe estar entre 1980 y ' + str(date.today().year + 1)
            )
        else:
            cleaned['vehicle_year'] = year

    if not partial or 'vehicle_plate' in data:
        plate = data.get('vehicle_plate')
        if not isinstance(plate, str) or not PLATE_PATTERN.match(plate.strip()):
            errors.append('La placa del vehículo es inválida')
        else:
            cleaned['vehicle_plate'] = plate.strip().upper()

    if not partial or 'pagomovil_phone' in data:
        phone = _clean_pagomovil_phone(data.get('pagomovil_phone'))
        if phone is None:
            errors.append('El teléfono de PagoMóvil es inválido, ejemplo: 04121234567')
        else:
            cleaned['pagomovil_phone'] = phone

    if not partial or 'pagomovil_ci' in data:
        ci = _clean_ci(data.get('pagomovil_ci'))
        if ci is None:
            errors.append('La cédula de PagoMóvil es inválida, ejemplo: V12345678')
        else:
            cleaned['pagomovil_ci'] = ci

    if not partial or 'pagomovil_bank' in data:
        bank = data.get('pagomovil_bank')
        if not isinstance(bank, str) or bank.strip() not in VALID_BANKS:
            errors.append('El banco de PagoMóvil es inválido')
        else:
            cleaned['pagomovil_bank'] = bank.strip()

    return cleaned, errors
