# PMS NestJS API — build from repo root: docker build -f backend/Dockerfile .
FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY backend/package.json backend/
RUN npm ci --workspace=backend --include-workspace-root
COPY backend backend
RUN npm run build -w backend

FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY backend/package.json backend/
RUN npm ci --workspace=backend --include-workspace-root --omit=dev
COPY --from=build /app/backend/dist backend/dist
COPY backend/src/database/migrations backend/src/database/migrations
EXPOSE 3000
CMD ["node", "backend/dist/main.js"]