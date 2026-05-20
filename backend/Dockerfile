# ============================================================================
#  AVIT API · Imagen de producción (gunicorn + Flask)
# ============================================================================

FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    ENVIRONMENT=production

WORKDIR /app

# Dependencias del sistema mínimas (cryptography y PyMySQL no necesitan más).
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Usuario sin privilegios.
RUN useradd --create-home --uid 10001 avit \
    && chown -R avit:avit /app
USER avit

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD curl -fsS http://127.0.0.1:3001/health || exit 1

# 4 workers sincronizados: suficiente para una API Flask con MySQL y
# llamadas externas (OSRM/Nominatim) que liberan el hilo mientras esperan.
CMD ["gunicorn", "--bind", "0.0.0.0:3001", "--workers", "4", "--threads", "4", "--timeout", "60", "--access-logfile", "-", "--error-logfile", "-", "wsgi:app"]
