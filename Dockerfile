# Stage 1: Build the React frontend
FROM node:22-alpine AS frontend-build
WORKDIR /build/frontend

COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci

COPY frontend/ ./
RUN npm run build

# Stage 2: Python backend + pre-built market.db + static SPA
FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    STATIC_DIR=/app/static \
    MARKET_DB_PATH=/app/backend/market.db \
    APP_DB_PATH=/data/app.db

WORKDIR /app/backend

COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/auth.py backend/config.py backend/db.py backend/graph.py backend/main.py backend/prompt.md backend/sp500_5yr.csv ./

# Pre-build the read-only market database once at build time and drop the raw CSV.
RUN python -c "import db; db.init_market_db()" && rm -f sp500_5yr.csv

COPY --from=frontend-build /build/frontend/dist /app/static

RUN useradd --create-home --shell /sbin/nologin appuser \
    && mkdir -p /data \
    && chown appuser:appuser /data

USER appuser

EXPOSE 8080
CMD ["sh", "-c", "exec uvicorn main:app --host 0.0.0.0 --port ${PORT:-8080}"]
