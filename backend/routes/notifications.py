from flask import Blueprint, g, request

from utils.helpers import ApiError, json_body, require_auth, success_json

notifications_bp = Blueprint('notifications', __name__)


@notifications_bp.route('', methods=['GET'], strict_slashes=False)
@require_auth
def get_notifications():
    skip = request.args.get('skip', type=int) or 0
    limit = request.args.get('limit', type=int) or 20
    skip = max(0, skip)
    limit = min(max(1, limit), 100)

    cursor = g.db.cursor()
    try:
        cursor.execute(
            'SELECT COUNT(*) AS total, COALESCE(SUM(is_read = 0), 0) AS unread '
            'FROM notifications WHERE user_id = %s',
            (g.user['id'],),
        )
        counts = cursor.fetchone()
        cursor.execute(
            'SELECT id, title, message, is_read, notification_type, related_id, created_at '
            'FROM notifications WHERE user_id = %s '
            'ORDER BY created_at DESC LIMIT %s OFFSET %s',
            (g.user['id'], limit, skip),
        )
        rows = cursor.fetchall()
    finally:
        cursor.close()

    notifications = []
    for row in rows:
        notifications.append(
            {
                'id': row['id'],
                'title': row['title'],
                'message': row['message'],
                'is_read': bool(row['is_read']),
                'notification_type': row['notification_type'],
                'related_id': row['related_id'],
                'created_at': row['created_at'],
            }
        )
    return success_json(
        {
            'notifications': notifications,
            'total': int(counts['total'] or 0),
            'unread': int(counts['unread'] or 0),
        },
        200,
    )


@notifications_bp.route('/mark-read', methods=['POST'])
@require_auth
def mark_read():
    data = json_body(required=False)
    notification_id = data.get('notification_id')
    cursor = g.db.cursor()
    try:
        if notification_id is not None:
            try:
                notification_id = int(notification_id)
            except (TypeError, ValueError):
                raise ApiError('El identificador de la notificación es inválido', 400)
            cursor.execute(
                'UPDATE notifications SET is_read = 1 WHERE id = %s AND user_id = %s',
                (notification_id, g.user['id']),
            )
        else:
            cursor.execute(
                'UPDATE notifications SET is_read = 1 WHERE user_id = %s',
                (g.user['id'],),
            )
        updated = cursor.rowcount
        g.db.commit()
    finally:
        cursor.close()
    return success_json(
        {'message': 'Notificaciones marcadas como leídas', 'updated': updated},
        200,
    )


@notifications_bp.route('/register-token', methods=['POST'])
@require_auth
def register_token():
    data = json_body(required=True)
    device_token = data.get('device_token')
    if not isinstance(device_token, str) or not device_token.strip():
        raise ApiError('El token del dispositivo es obligatorio', 400)
    device_token = device_token.strip()
    if len(device_token) > 500:
        raise ApiError('El token del dispositivo es inválido', 400)
    device_type = data.get('device_type') or 'web'
    if not isinstance(device_type, str) or len(device_type) > 50:
        raise ApiError('El tipo de dispositivo es inválido', 400)
    app_version = data.get('app_version') or ''
    if not isinstance(app_version, str) or len(app_version) > 20:
        raise ApiError('La versión de la aplicación es inválida', 400)

    cursor = g.db.cursor()
    try:
        cursor.execute(
            'INSERT INTO device_tokens (user_id, device_token, device_type, app_version) '
            'VALUES (%s, %s, %s, %s) '
            'ON DUPLICATE KEY UPDATE device_type = VALUES(device_type), '
            'app_version = VALUES(app_version), updated_at = NOW()',
            (g.user['id'], device_token, device_type.strip(), app_version.strip()),
        )
        g.db.commit()
    finally:
        cursor.close()
    return success_json({'message': 'Token de dispositivo registrado'}, 200)
