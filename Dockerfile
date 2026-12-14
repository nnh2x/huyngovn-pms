# PMS API for Google Cloud Run — build context = repo root.
#   docker build -f Dockerfile -t pms-api .
#   docker run --rm -p 8080:8080 -e DATABASE_URL=... -e MIGRATIONS_RUN=true pms-api
# Cloud Run (source deploy) expects the Dockerfile at the repo root; the
# Cloud Build trigger in deploy/cloud-run/ uses deploy/cloud-run/Dockerfile.
# Keep this file in sync with deploy/cloud-run/Dockerfile (identical steps).
# Cloud Run injects PORT (default 8080); backend/src/config/configuration.ts reads it.
# Node 22 (not 20): lockfile deps require >=22, and native modules
# (bcrypt, better-sqlite3) need python3/make/g++ when no prebuild matches the arch.
FROM node:22-slim AS build
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
COPY backend/package.json backend/
RUN npm ci --workspace=backend --include-workspace-root
COPY backend backend
RUN npm run build -w backend

FROM node:22-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    PORT=8080
COPY package.json package-lock.json ./
COPY backend/package.json backend/
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
    && npm ci --workspace=backend --include-workspace-root --omit=dev \
    && apt-get purge -y python3 make g++ \
    && apt-get autoremove -y \
    && rm -rf /var/lib/apt/lists/*
COPY --from=build /app/backend/dist backend/dist
# Uploaded documents live on local disk (ephemeral on Cloud Run — see deploy/cloud-run/README.md).
RUN mkdir -p /app/uploads && chown -R node:node /app/uploads /app/backend
USER node
EXPOSE 8080
CMD ["node", "backend/dist/main.js"]
