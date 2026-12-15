# Deploy PMS (free tier) — Google Cloud Run + Neon + Cloudflare Pages

Kiến trúc sau khi deploy:

```
Browser ──► Cloudflare Pages ──► Cloud Run pms-api ──► Neon Postgres
                                      ├──────────────► Managed Redis (BullMQ)
                                      └──────────────► S3-compatible storage
Cloud Run pms-worker ─────────► Neon + Redis + S3-compatible storage
```

| Phần | Nền tảng | Free tier / lưu ý | a
|---|---|---|
| Frontend | Cloudflare Pages | Đã có `frontend/wrangler.toml` + `frontend/public/_redirects` (SPA fallback) |
| Backend API | Google Cloud Run | API nhận upload nhanh; cần Redis và object storage |
| Import worker | Cloud Run service riêng | Chạy `node backend/dist/worker-main.js`; giữ ít nhất 1 instance với CPU luôn cấp |
| Database | Neon Postgres | Trạng thái Job, lịch sử và audit bền vững |
| Queue / files | Managed Redis + S3-compatible storage | Redis chỉ schedule job; file không lưu trên disk ephemeral |

Giới hạn cần biết:

- **Master Data import** cần managed Redis và S3-compatible object storage trước khi bật production. Không lưu file Excel trên disk Cloud Run.
- First request sau idle có cold start; lần boot đầu tiên chạy migrations nên có thể mất 1–2 phút.
- GCP vẫn yêu cầu billing account (thẻ) dù Cloud Run có free tier hằng tháng.

## Chuẩn bị code (đã có trong repo)

- `deploy/cloud-run/Dockerfile` (context = repo root) — build workspace `backend`, chạy `node backend/dist/main.js`, bind `0.0.0.0:$PORT`.
- `MIGRATIONS_RUN=true` → TypeORM tự chạy migrations từ `dist/database/migrations/*.js` lúc boot (DB trống được tạo schema). `--max-instances 1` tránh race khi nhiều instance cùng migrate.
- `deploy/cloud-run/Dockerfile.dockerignore` loại `.env`, `node_modules`, `dist` khỏi build context.
- `deploy/cloud-run/cloudbuild.yaml` + `deploy/cloud-run/deploy.sh` — build bằng Cloud Build, deploy Cloud Run.
- Build performance (layer cache 2 đầu API/worker dùng chung 1 image, Buildx registry cache trên Artifact Registry): xem `DOCKER-BUILD-PERFORMANCE.md` cùng thư mục — gồm benchmark trước/sau, IAM cần thiết cho trigger `qa`, và cấu hình lọc file cho trigger.

## Bước 1 — Tạo Neon Postgres

1. Tạo project tại https://neon.tech, region **Singapore (ap-southeast-1)**.
2. Lấy connection string dạng pooled (hostname chứa `-pooler`), ví dụ:
   `postgresql://neondb_owner:<PASS>@<host>-pooler.<region>.aws.neon.tech/neondb?sslmode=require`
3. Giữ chuỗi này cho bước 3 (`DATABASE_URL`). Không commit vào git.

## Bước 2 — Tạo Cloudflare Pages project (lấy domain cho CORS)

1. Cloudflare Dashboard → Workers & Pages → Create project → Pages → Connect to Git (repo này), hoặc tạo thẳng từ dashboard.
2. Build settings: **Root directory** `frontend`, **Build command** `npm run build`, **Build output** `dist`.
3. Tạo project trước để biết domain (dạng `https://<project>.pages.dev`) — domain này dùng làm `CORS_ORIGINS` ở bước 3. `VITE_API_BASE_URL` chỉ set được sau khi có URL backend (bước 4).

## Bước 3 — Deploy backend lên Cloud Run

Cài gcloud CLI (https://cloud.google.com/sdk/docs/install), tạo GCP project + gắn billing account, rồi chạy:

```bash
gcloud auth login

export DATABASE_URL='postgresql://...'            # Neon, từ bước 1
export REDIS_URL='rediss://...'                   # Managed Redis
export S3_BUCKET='pms-files'
export S3_REGION='ap-southeast-1'
export S3_ENDPOINT='https://...'                  # omit for AWS S3
export JWT_ACCESS_SECRET="$(openssl rand -hex 32)"
export JWT_REFRESH_SECRET="$(openssl rand -hex 32)"
export CORS_ORIGINS='https://<project>.pages.dev' # domain từ bước 2
# Tuỳ chọn: AI_API_KEY=... AI_MODEL=...

./deploy/cloud-run/deploy.sh <PROJECT_ID> asia-southeast1
```

Script sẽ: enable APIs (`run`, `artifactregistry`, `cloudbuild`) → tạo Artifact Registry repo `pms` → build image bằng Cloud Build (`deploy/cloud-run/cloudbuild.yaml`, tag = git short-sha) → `gcloud run deploy` với env `NODE_ENV=production`, `DB_SSL=true`, `MIGRATIONS_RUN=true`, cổng 8080.

Deploy script forwards the import variables from the shell to the API. Supply S3 keys as `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY`, or attach a workload identity that can access the bucket. Configure the same values on the worker. Redis and the bucket should be near the database.

> Existing database/JWT values and forwarded import variables are passed as environment variables by this helper. Use Secret Manager references for credentials in production.

### Import worker riêng

Build cùng image rồi deploy thành Cloud Run service thứ hai. Chỉ API chạy migration; worker dùng cùng PostgreSQL, Redis và bucket.

```bash
gcloud run deploy pms-worker \
  --image "$IMAGE" --region asia-southeast1 --platform managed \
  --command node --args backend/dist/worker-main.js \
  --port 8080 --cpu 1 --memory 1Gi --min 1 --max 1 \
  --no-cpu-throttling --timeout 3600 \
  --set-env-vars NODE_ENV=production,PMS_ROLE=worker,DB_SSL=true,DATABASE_URL="$DATABASE_URL",REDIS_URL="$REDIS_URL",S3_REGION="$S3_REGION",S3_BUCKET="$S3_BUCKET",S3_ENDPOINT="$S3_ENDPOINT" \
  --set-secrets S3_ACCESS_KEY_ID=pms-s3-access-key:latest,S3_SECRET_ACCESS_KEY=pms-s3-secret-key:latest
```

Configure `MASTER_DATA_IMPORT_CONCURRENCY`, `MASTER_DATA_IMPORT_BATCH_SIZE`, `MASTER_DATA_IMPORT_ATTEMPTS`, `MASTER_DATA_IMPORT_MAX_ACTIVE_PER_TENANT`, and `MASTER_DATA_IMPORT_RETENTION_DAYS` on both services. Local development uses the S3-compatible SeaweedFS gateway: copy `.env.example` to `.env`, then run `docker compose up -d redis s3`.

Kiểm tra:

```bash
curl -m 180 https://<service>-<hash>-<region>.a.run.app/api/v1/health
# Swagger: https://<service-...>.a.run.app/api/docs
```

Lần đầu `health` có thể mất tới ~2 phút vì cold start + chạy 84 migrations. Xem log khi lỗi:

```bash
gcloud run services logs read pms-api --region asia-southeast1
```

## Bước 4 — Deploy frontend

Trong Cloudflare Pages project (bước 2), thêm **Environment variable** (Production):

```
VITE_API_BASE_URL=https://<service>-<hash>-<region>.a.run.app/api/v1
```

rồi redeploy. Lưu ý: Vite nhúng env lúc **build**, đổi env là phải build lại.

Cách thủ công bằng CLI:

```bash
cd frontend
VITE_API_BASE_URL=https://<service-...>.a.run.app/api/v1 npm run build
npx wrangler pages deploy dist --project-name <project>
```

## Bước 5 — Tạo admin đầu tiên (DB trống chưa có user nào)

`POST /tenants` cần `platform_admin`, còn `register` bắt buộc đã có tenant — nên phải insert `platform_admin` trực tiếp vào DB một lần:

```bash
# Sinh bcrypt hash bằng deps của backend (chạy trong thư mục backend/)
node -e "const b=require('bcrypt'); console.log(b.hashSync(process.argv[1],12))" 'YourStrongPass1!'
```

Rồi chạy trong Neon SQL Editor:

```sql
INSERT INTO users (id, email, password_hash, must_change_password, role,
                   account_status, supplier_portal_role, tenant_id, supplier_profile_id,
                   created_at, updated_at)
VALUES (gen_random_uuid(), 'admin@your-company.com', '<HASH>', true, 'platform_admin',
        'active', NULL, NULL, NULL, now(), now())
ON CONFLICT (email) DO NOTHING;
```

Sau đó: đăng nhập (`POST /api/v1/auth/login`) → đổi mật khẩu lần đầu (`POST /api/v1/auth/change-password` với `currentPassword`/`newPassword`; tài khoản còn `must_change_password=true` sẽ bị chặn mọi API khác bằng 403) → đăng nhập lại bằng mật khẩu mới → tạo tenant (`POST /api/v1/tenants` với `slug` + `name`) → đăng ký user buyer đầu tiên (`POST /api/v1/auth/register` với `role=buyer`, `tenantId`) hoặc đăng ký qua UI.

## Cập nhật bản mới

Chạy lại `./deploy/cloud-run/deploy.sh <PROJECT_ID> asia-southeast1` (tag tự đổi theo git sha). Migrations mới tự chạy lúc boot nếu `MIGRATIONS_RUN=true`.

Push lên branch `qa` chạy `.cloudbuild.yaml` ở repo root: build 1 lần (Buildx + registry cache `:buildcache` trên Artifact Registry — lần đầu lạnh, các lần sau bỏ qua `npm ci` khi lockfile không đổi), push 1 lần, rồi deploy cùng image cho API (`pms-dev`) và worker (`pms-worker`, nếu service đã tồn tại) song song. Chi tiết và cách đo thời gian trước/sau: `DOCKER-BUILD-PERFORMANCE.md`.

Rollback revision cũ:

```bash
gcloud run services list --region asia-southeast1
gcloud run revisions list --service pms-api --region asia-southeast1
gcloud run services update-traffic pms-api --region asia-southeast1 --to-revisions=<REVISION>=100
```

## Troubleshooting thường gặp

| Triệu chứng | Kiểm tra |
|---|---|
| Boot loop / startup probe fail | `gcloud run services logs read` — thường do `DATABASE_URL` sai hoặc DB_SSL; lần boot đầu chạy migrations nên đợi ≥ 2 phút |
| `health` 503 | DB chưa connect được (Neon wake/sai mật khẩu) hoặc `MIGRATIONS_RUN` lỗi migration — xem log chi tiết |
| Frontend gọi API lỗi CORS | `CORS_ORIGINS` trên Cloud Run chưa đúng domain Pages; đổi xong phải redeploy backend |
| Frontend gọi API 404 | `VITE_API_BASE_URL` sai/thiếu `/api/v1`, hoặc build trước khi set env — build lại frontend |
| Đăng nhập được nhưng không tạo được tenant | Chưa insert `platform_admin` (bước 5) hoặc role không đúng `platform_admin` |
