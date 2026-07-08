# syntax=docker/dockerfile:1

# ---- frontend build -----------------------------------------------------
FROM node:22-alpine AS frontend
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# ---- python runtime -------------------------------------------------------
FROM python:3.12-slim AS runtime
WORKDIR /app

RUN pip install --no-cache-dir uv

COPY pyproject.toml uv.lock ./
COPY src/ src/
RUN uv sync --frozen --no-dev

COPY --from=frontend /app/src/loja_scrapper/web/static/ src/loja_scrapper/web/static/

ENV PATH="/app/.venv/bin:${PATH}" \
    LOJA_DB=/app/data/loja.db \
    LOJA_HOST=0.0.0.0 \
    LOJA_SCHEDULER=1

EXPOSE 8501
VOLUME ["/app/data"]

CMD ["python", "-m", "loja_scrapper.web"]
