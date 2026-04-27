"""
Fachada de configuración del backend.

Todo el código de la API importa `Config` desde aquí (`from config import Config`).
Los valores viven en `config/app.config.py`; los secretos y las API keys, en
`backend/.env`. Este archivo solo expone la clase para no tocar las rutas.
"""

from config.settings import Config  # noqa: F401

__all__ = ['Config']
