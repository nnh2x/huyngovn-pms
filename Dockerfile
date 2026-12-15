# PMS API/Worker for Google Cloud Run — build context = repo root.
#   docker build -f deploy/cloud-run/Dockerfile -t pms-api .
#   docker run --rm -p 8080:8080 -e DATABASE_URL=... -e MIGRATIONS_RUN=true pms-api
# One image serves both services: the worker overrides the command with
#   node backend/dist/worker-main.js   (see deploy/cloud-run/README.md)
# Cloud Run (source deploy) expects the Dockerfile at the repo root; the
# Cloud Build trigger uses deploy/cloud-run/Dockerfile. Keep the copies in
# sync: ./Dockerfile and this file (identical), plus backend/Dockerfile
# (Render; same steps, no PORT/EXPOSE).
# Cloud Run injects PORT (default 8080); backend/src/config/configuration.ts reads it.
# Node 22 (not 20): lockfile deps require >=22, and native modules
# (bcrypt, better-sqlite3) need python3/make/g++ when no prebuild matches the arch.
# Debian slim (not Alpine): bcrypt/better-sqlite3 prebuilds are glibc.
#
# Layer order is cache-first: base -> native tools -> manifests -> npm ci ->
# source -> build. Cloud Build uses BuildKit registry cache (mode=max, see
# .cloudbuild.yaml), so deps/prod-deps layers survive between builds until
# package-lock.json changes; source-only changes skip `npm ci` entirely.
# Intentionally no `--mount=type=cache`: that is BuildKit-only and breaks
# classic-builder / Cloud Run source-deploy builds ("the --mount option
# requires BuildKit"). Cross-build reuse comes from the registry layer
# cache above; keep this file free of BuildKit-only syntax.

FROM node:22-slim AS base
WORKDIR /app

# Build tools for native modules. One shared layer for deps/prod-deps;
# never installed in the runtime stage.
FROM base AS native-tools
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/*

# Full dependencies (incl. dev) for compiling. Only the root + backend
# manifests are needed: `npm ci --workspace=backend` works without the
# other workspace manifests (frontend/, tools/ are dockerignored).
FROM native-tools AS deps
COPY package.json package-lock.json ./
COPY backend/package.json backend/
RUN npm ci --workspace=backend --include-workspace-root --no-audit --no-fund

FROM deps AS builder
# Only what `nest build` reads (tsconfig.build.json excludes test/scripts).
# Migrations compile from src/database into dist, as before.
COPY backend/tsconfig.json backend/tsconfig.build.json backend/nest-cli.json backend/
COPY backend/src backend/src
RUN npm run build -w backend

# Production dependencies in their own layer-cached stage, so a source-only
# change reuses the previous build's prod-deps layer from the registry cache.
FROM native-tools AS prod-deps
COPY package.json package-lock.json ./
COPY backend/package.json backend/
RUN npm ci --workspace=backend --include-workspace-root --omit=dev --no-audit --no-fund

FROM base AS runtime
ENV NODE_ENV=production \
    PORT=8080
# Runtime ships only production node_modules + compiled dist. Native modules
# were built in prod-deps on the same glibc base image, so no build tools,
# apt caches or purged-package residue end up in the final image.
COPY --chown=node:node --from=prod-deps /app/node_modules ./node_modules
COPY --chown=node:node package.json package-lock.json ./
COPY --chown=node:node backend/package.json backend/
COPY --chown=node:node --from=builder /app/backend/dist backend/dist
# Uploaded documents live on local disk (ephemeral on Cloud Run — see deploy/cloud-run/README.md).
RUN mkdir -p /app/uploads && chown node:node /app/uploads
USER node
EXPOSE 8080
CMD ["node", "backend/dist/main.js"]
