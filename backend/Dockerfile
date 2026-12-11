# PMS NestJS API — build from repo root: docker build -f backend/Dockerfile .
# Kept for Render (render.yaml); Cloud Run uses deploy/cloud-run/Dockerfile (same steps).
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
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY backend/package.json backend/
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
    && npm ci --workspace=backend --include-workspace-root --omit=dev \
    && apt-get purge -y python3 make g++ \
    && apt-get autoremove -y \
    && rm -rf /var/lib/apt/lists/*
COPY --from=build /app/backend/dist backend/dist
RUN mkdir -p /app/uploads && chown -R node:node /app/uploads /app/backend
USER node
CMD ["node", "backend/dist/main.js"]
