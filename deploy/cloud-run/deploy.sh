#!/usr/bin/env bash
# Deploy PMS backend to Google Cloud Run (free tier) via Cloud Build + Artifact Registry.
#
# Prerequisites:
#   - gcloud CLI installed and authenticated: gcloud auth login
#   - A GCP billing account linked to the project (Cloud Run free tier still needs billing)
#   - A Postgres DATABASE_URL (Neon/Supabase free — see deploy/cloud-run/README.md)
#
# Usage:
#   export DATABASE_URL='postgresql://user:pass@host/db?sslmode=require'
#   export JWT_ACCESS_SECRET="$(openssl rand -hex 32)"
#   export JWT_REFRESH_SECRET="$(openssl rand -hex 32)"
#   export CORS_ORIGINS='https://huyngovn-pms.pages.dev,http://localhost:5173'
#   ./deploy/cloud-run/deploy.sh <PROJECT_ID> [REGION]
#
# Optional: AI_API_KEY, AI_PROVIDER, AI_MODEL, AI_BASE_URL are forwarded when set.
set -euo pipefail

cd "$(dirname "$0")/../.."

PROJECT_ID="${1:-${PROJECT_ID:-$(gcloud config get-value project 2>/dev/null || true)}}"
REGION="${2:-${REGION:-asia-southeast1}}"
SERVICE="${SERVICE:-pms-api}"
AR_REPO="${AR_REPO:-pms}"

command -v gcloud >/dev/null || { echo "ERROR: gcloud CLI not found. Install: https://cloud.google.com/sdk/docs/install" >&2; exit 1; }
[ -n "$PROJECT_ID" ] && [ "$PROJECT_ID" != "(unset)" ] || { echo "ERROR: pass PROJECT_ID as arg 1 or set gcloud project." >&2; exit 1; }
for var in DATABASE_URL JWT_ACCESS_SECRET JWT_REFRESH_SECRET CORS_ORIGINS REDIS_URL S3_BUCKET; do
  [ -n "${!var:-}" ] || { echo "ERROR: $var is not set (see deploy/cloud-run/README.md)." >&2; exit 1; }
done
[ ${#JWT_ACCESS_SECRET} -ge 32 ] || { echo "ERROR: JWT_ACCESS_SECRET must be >= 32 chars." >&2; exit 1; }
[ ${#JWT_REFRESH_SECRET} -ge 32 ] || { echo "ERROR: JWT_REFRESH_SECRET must be >= 32 chars." >&2; exit 1; }

TAG="${TAG:-$(git rev-parse --short HEAD 2>/dev/null || echo latest)}"
IMAGE="${REGION}-docker.pkg.dev/${PROJECT_ID}/${AR_REPO}/${SERVICE}:${TAG}"

echo "==> Project=${PROJECT_ID} Region=${REGION} Image=${IMAGE}"
gcloud config set project "$PROJECT_ID" >/dev/null

echo "==> Enabling APIs (run, artifactregistry, cloudbuild)..."
gcloud services enable run.googleapis.com artifactregistry.googleapis.com cloudbuild.googleapis.com --quiet

echo "==> Ensuring Artifact Registry repository '${AR_REPO}'..."
gcloud artifacts repositories describe "$AR_REPO" --location="$REGION" >/dev/null 2>&1 \
  || gcloud artifacts repositories create "$AR_REPO" \
       --repository-format=docker --location="$REGION" \
       --description="PMS container images" --quiet

echo "==> Building image with Cloud Build (deploy/cloud-run/cloudbuild.yaml)..."
gcloud builds submit --config deploy/cloud-run/cloudbuild.yaml --substitutions=_IMAGE="$IMAGE" .

DEPLOY_ARGS=(
  --image "$IMAGE"
  --region "$REGION"
  --platform managed
  --port 8080
  --cpu 1
  --memory 512Mi
  --min-instances 0
  --max-instances 1
  --timeout 300
  --allow-unauthenticated
  --set-env-vars "NODE_ENV=production"
  --set-env-vars "DB_SSL=true"
  --set-env-vars "MIGRATIONS_RUN=true"
  --set-env-vars "API_PREFIX=api"
  --set-env-vars "API_VERSION=1"
  --set-env-vars "CORS_ORIGINS=${CORS_ORIGINS}"
  --set-env-vars "DATABASE_URL=${DATABASE_URL}"
  --set-env-vars "JWT_ACCESS_SECRET=${JWT_ACCESS_SECRET}"
  --set-env-vars "JWT_REFRESH_SECRET=${JWT_REFRESH_SECRET}"
)
for var in REDIS_URL S3_ENDPOINT S3_REGION S3_BUCKET S3_ACCESS_KEY_ID S3_SECRET_ACCESS_KEY MASTER_DATA_IMPORT_CONCURRENCY MASTER_DATA_IMPORT_BATCH_SIZE MASTER_DATA_IMPORT_ATTEMPTS MASTER_DATA_IMPORT_MAX_ACTIVE_PER_TENANT MASTER_DATA_IMPORT_RETENTION_DAYS; do
  if [ -n "${!var:-}" ]; then
    DEPLOY_ARGS+=(--set-env-vars "${var}=${!var}")
  fi
done
for var in AI_API_KEY AI_PROVIDER AI_MODEL AI_BASE_URL; do
  if [ -n "${!var:-}" ]; then
    DEPLOY_ARGS+=(--set-env-vars "${var}=${!var}")
  fi
done

echo "==> Deploying Cloud Run service '${SERVICE}' (free-tier sizing; first boot runs DB migrations)..."
gcloud run deploy "$SERVICE" "${DEPLOY_ARGS[@]}" --quiet

URL="$(gcloud run services describe "$SERVICE" --region "$REGION" --format='value(status.url)')"
echo
echo "Deployed: ${URL}"
echo "Health:   ${URL}/api/v1/health"
echo "Swagger:  ${URL}/api/docs"
echo "Next: set frontend VITE_API_BASE_URL=${URL}/api/v1 and deploy to Cloudflare Pages (deploy/cloud-run/README.md)."
