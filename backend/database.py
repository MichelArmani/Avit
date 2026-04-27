import logging
import threading

import pymysql
from flask import g
from pymysql.cursors import DictCursor

from config import Config

logger = logging.getLogger(__name__)

_pool = None
_pool_lock = threading.Lock()
_dbutils_missing = False


def _connection_kwargs():
    kwargs = {
        'host': Config.MYSQL_HOST,
        'port': Config.MYSQL_PORT,
        'user': Config.MYSQL_USER,
        'password': Config.MYSQL_PASSWORD,
        'database': Config.MYSQL_DB,
        'charset': 'utf8mb4',
        'use_unicode': True,
        'cursorclass': DictCursor,
        'connect_timeout': Config.MYSQL_CONNECT_TIMEOUT,
        'read_timeout': Config.MYSQL_READ_TIMEOUT,
        'write_timeout': Config.MYSQL_WRITE_TIMEOUT,
        'autocommit': False,
    }
    if Config.MYSQL_SSL:
        kwargs['ssl_disabled'] = False
        ssl_params = {'check_hostname': False}
        if Config.MYSQL_SSL_CA:
            ssl_params['ca'] = Config.MYSQL_SSL_CA
        kwargs['ssl'] = ssl_params
    return kwargs


def init_pool():
    global _pool, _dbutils_missing
    with _pool_lock:
        if _pool is not None:
            return _pool
        try:
            from DBUtils.PooledDB import PooledDB
        except ImportError:
            if not _dbutils_missing:
                logger.warning('DBUtils no está instalado, se usarán conexiones directas')
                _dbutils_missing = True
            return None
        try:
            _pool = PooledDB(
                creator=pymysql,
                maxconnections=Config.MYSQL_POOL_SIZE,
                mincached=min(2, Config.MYSQL_POOL_SIZE),
                maxcached=min(10, Config.MYSQL_POOL_SIZE),
                blocking=True,
                maxusage=Config.MYSQL_POOL_RECYCLE,
                ping=1,
                **_connection_kwargs(),
            )
            logger.info('Pool MySQL inicializado con máximo %s conexiones', Config.MYSQL_POOL_SIZE)
        except Exception:
            _pool = None
            logger.exception('No se pudo inicializar el pool de MySQL')
        return _pool


def get_db():
    pool = _pool if _pool is not None else init_pool()
    if pool is not None:
        try:
            return pool.connection()
        except Exception:
            logger.exception('Error obteniendo una conexión del pool, se usa conexión directa')
    return pymysql.connect(**_connection_kwargs())


def get_request_db():
    db = getattr(g, 'db', None)
    if db is None:
        db = get_db()
        g.db = db
    return db


def ping_database(db):
    try:
        db.ping(reconnect=True)
        return True
    except Exception:
        logger.exception('El ping a MySQL falló')
        return False


def mark_request_rollback():
    try:
        g.db_rollback = True
    except RuntimeError:
        logger.warning('No hay contexto de aplicación para marcar el rollback')


def close_db(exception=None):
    db = g.pop('db', None)
    if db is None:
        return
    try:
        if exception is not None or getattr(g, 'db_rollback', False):
            db.rollback()
        else:
            db.commit()
    except Exception:
        logger.exception('Error cerrando la transacción de MySQL')
        try:
            db.rollback()
        except Exception:
            logger.exception('Error revirtiendo la transacción de MySQL')
    finally:
        try:
            db.close()
        except Exception:
            logger.exception('Error cerrando la conexión de MySQL')
