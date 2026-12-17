FROM node:22-bookworm-slim AS frontend
WORKDIR /build
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
ENV VITE_API_BASE_URL=/api
RUN npm run build

FROM python:3.12-slim-bookworm AS runtime
ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    FRONTEND_DIST_DIR=/app/frontend-dist \
    DATABASE_URL=sqlite:////var/lib/patchdna/patchdna.db \
    DEMO_ONLY=true \
    PORT=10000

WORKDIR /app
RUN groupadd --gid 10001 patchdna \
    && useradd --uid 10001 --gid patchdna --no-create-home patchdna \
    && install -d -o patchdna -g patchdna /var/lib/patchdna
COPY backend/requirements.txt ./requirements.txt
RUN python -m pip install --no-cache-dir -r requirements.txt
COPY backend/app ./app
COPY backend/main.py ./main.py
COPY --from=frontend /build/dist ./frontend-dist

USER patchdna
EXPOSE 10000
CMD ["sh", "-c", "exec uvicorn main:app --host 0.0.0.0 --port \"$PORT\""]
