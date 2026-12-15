# PMS NestJS API — build from repo root: docker build -f backend/Dockerfile .
# Kept for Render (render.yaml); Cloud Run uses deploy/cloud-run/Dockerfile
# (same steps; that copy also sets PORT=8080/EXPOSE for Cloud Run).
# See deploy/cloud-run/Dockerfile header for the stage/cache rationale.
FROM node:22-slim AS base
WORKDIR /app

FROM base AS native-tools
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/*

FROM native-tools AS deps
COPY package.json package-lock.json ./
COPY backend/package.json backend/
RUN --mount=type=cache,target=/root/.npm \
    npm ci --workspace=backend --include-workspace-root --no-audit --no-fund

FROM deps AS builder
COPY backend/tsconfig.json backend/tsconfig.build.json backend/nest-cli.json backend/
COPY backend/src backend/src
RUN npm run build -w backend

FROM native-tools AS prod-deps
COPY package.json package-lock.json ./
COPY backend/package.json backend/
RUN --mount=type=cache,target=/root/.npm \
    npm ci --workspace=backend --include-workspace-root --omit=dev --no-audit --no-fund

FROM base AS runtime
ENV NODE_ENV=production
COPY --chown=node:node --from=prod-deps /app/node_modules ./node_modules
COPY --chown=node:node package.json package-lock.json ./
COPY --chown=node:node backend/package.json backend/
COPY --chown=node:node --from=builder /app/backend/dist backend/dist
RUN mkdir -p /app/uploads && chown node:node /app/uploads
USER node
CMD ["node", "backend/dist/main.js"]
