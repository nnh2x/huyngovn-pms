# Deploy PMS (free tier) — Google Cloud Run + Neon + Cloudflare Pages

Kiến trúc sau khi deploy:

```
Browser ──► Cloudflare Pages (frontend, free) ──► Cloud Run pms-api (backend NestJS, free tier)
                                                    │
                                                    └──► Neon Postgres (free, DATABASE_URL, DB_SSL=true)
```

| Phần | Nền tảng | Free tier / lưu ý |
|---|---|---|
| Frontend | Cloudflare Pages | Đã có `frontend/wrangler.toml` + `frontend/public/_redirects` (SPA fallback) |
| Backend | Google Cloud Run | Request-based billing: 2M request, ~180k vCPU-sec, ~360k GiB-sec miễn phí/tháng; `--min-instances 0` nên scale-to-zero (có cold start vài giây), `--max-instances 1`, 1 CPU / 512Mi |
| Database | Neon Postgres (free) | Tự wake khi có query, không hết hạn 30 ngày như Render Postgres, không pause như Supabase free. Chọn region `ap-southeast-1` (Singapore) cho gần |

Giới hạn cần biết:

- **File upload** (`/app/uploads`) nằm trên đĩa container — Cloud Run là ephemeral, file mất khi instance recycle/redeploy (metadata trong DB vẫn còn nhưng file vật lý không). Chỉ hợp lý cho demo; production cần GCS/S3 sau này.
- First request sau idle có cold start; lần boot đầu tiên chạy migrations nên có thể mất 1–2 phút.
- GCP vẫn yêu cầu billing account (thẻ) dù Cloud Run có free tier hằng tháng.

## Chuẩn bị code (đã có trong repo)

- `deploy/cloud-run/Dockerfile` (context = repo root) — build workspace `backend`, chạy `node backend/dist/main.js`, bind `0.0.0.0:$PORT`.
- `MIGRATIONS_RUN=true` → TypeORM tự chạy migrations từ `dist/database/migrations/*.js` lúc boot (DB trống được tạo schema). `--max-instances 1` tránh race khi nhiều instance cùng migrate.
- `deploy/cloud-run/Dockerfile.dockerignore` loại `.env`, `node_modules`, `dist` khỏi build context.
- `deploy/cloud-run/cloudbuild.yaml` + `deploy/cloud-run/deploy.sh` — build bằng Cloud Build, deploy Cloud Run.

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
export JWT_ACCESS_SECRET="$(openssl rand -hex 32)"
export JWT_REFRESH_SECRET="$(openssl rand -hex 32)"
export CORS_ORIGINS='https://<project>.pages.dev' # domain từ bước 2
# Tuỳ chọn: AI_API_KEY=... AI_MODEL=...

./deploy/cloud-run/deploy.sh <PROJECT_ID> asia-southeast1
```

Script sẽ: enable APIs (`run`, `artifactregistry`, `cloudbuild`) → tạo Artifact Registry repo `pms` → build image bằng Cloud Build (`deploy/cloud-run/cloudbuild.yaml`, tag = git short-sha) → `gcloud run deploy` với env `NODE_ENV=production`, `DB_SSL=true`, `MIGRATIONS_RUN=true`, cổng 8080.

> Secrets hiện được truyền dạng env var thuần cho gọn. Nâng cấp sau: lưu vào Secret Manager rồi đổi sang `--set-secrets` trong script.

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
