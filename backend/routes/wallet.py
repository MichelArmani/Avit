from flask import Blueprint, g, request

from utils.helpers import ApiError, require_auth, success_json

wallet_bp = Blueprint('wallet', __name__)


@wallet_bp.route('', methods=['GET'], strict_slashes=False)
@require_auth
def get_wallet():
    limit = request.args.get('limit', type=int) or 50
    limit = min(max(1, limit), 100)

    cursor = g.db.cursor()
    try:
        cursor.execute('SELECT wallet_balance FROM users WHERE id = %s', (g.user['id'],))
        user = cursor.fetchone()
        cursor.execute(
            'SELECT id, amount, transaction_type, status, description, created_at '
            'FROM wallet_transactions WHERE user_id = %s '
            'ORDER BY created_at DESC LIMIT %s',
            (g.user['id'], limit),
        )
        rows = cursor.fetchall()
    finally:
        cursor.close()

    transactions = []
    for row in rows:
        transactions.append(
            {
                'id': row['id'],
                'amount': float(row['amount'] or 0),
                'transaction_type': row['transaction_type'],
                'status': row['status'],
                'description': row['description'] or '',
                'created_at': row['created_at'],
            }
        )
    return success_json(
        {
            'balance': float(user['wallet_balance'] or 0) if user is not None else 0.0,
            'currency': 'USD',
            'transactions': transactions,
        },
        200,
    )


@wallet_bp.route('/withdraw', methods=['POST'])
@require_auth
def withdraw():
    raise ApiError('Las retiradas no están disponibles por el momento', 501)
