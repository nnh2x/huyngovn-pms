# Deploy PMS lên Cloudflare (và backend đi kèm)

Stack hiện tại: **Vite/React** (frontend) + **NestJS + PostgreSQL** (backend). Cloudflare **Pages** phù hợp cho frontend tĩnh; **Workers không chạy** NestJS/TypeORM/Postgres nguyên khối — cần một nơi chạy API (VPS, Fly.io, Railway, Render, …) hoặc **Cloudflare Tunnel** tới máy có Docker.

## Kiến trúc đề xuất

```text
User → Cloudflare (DNS + CDN)
         ├─ pms.example.com        → Cloudflare Pages (frontend/dist)
         └─ api.pms.example.com    → Origin (Docker NestJS) hoặc Tunnel
                                      └─ PostgreSQL (Neon / Supabase / VPS)
```

## 1. PostgreSQL (Supabase)

1. Tạo project Supabase → **Session pooler** URI (thường `aws-1-<region>.pooler.supabase.com:6543`, user `postgres.<ref>`).
2. Production/staging env:

   `DATABASE_URL=<pooler-uri>` và `DB_SSL=true` (xem `docs/deploy/README.md`).

3. Migration **một lần** trước khi bật API:

   ```bash
   npm ci && npm run db:migrate
   ```

## 2. Backend (API)

### Docker (khuyến nghị)

Từ thư mục gốc repo:

```bash
docker build -f backend/Dockerfile -t pms-backend .
docker run --rm -p 3000:3000 --env-file backend/.env pms-backend
```

**Production `.env` (tối thiểu):**

- `NODE_ENV=production`
- `PORT=3000`
- JWT secrets mạnh (≥32 ký tự), **không** dùng giá trị mẫu
- `CORS_ORIGINS=https://pms.example.com` (đúng URL Pages, không dấu `/` cuối)
- `DB_*` trỏ tới Postgres cloud

### Cloudflare Tunnel (tùy chọn)

Nếu API chạy nội bộ/VPS: [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/) map `api.pms.example.com` → `localhost:3000`, bật proxy orange cloud.

## 3. Frontend — Cloudflare Pages

### Dashboard (lần đầu)

1. [Cloudflare Dashboard](https://dash.cloudflare.com) → **Workers & Pages** → **Create** → **Pages** → Connect GitHub repo `huyngovn-pms`.
2. **Build settings:**

   | Field | Value |
   |--------|--------|
   | Framework preset | None |
   | Root directory | `/` (repo root) |
   | Build command | `npm ci && npm run build:fe` |
   | Build output directory | `frontend/dist` |

3. **Environment variables** (Production):

   | Name | Example |
   |------|---------|
   | `NODE_VERSION` | `20` |
   | `VITE_API_BASE_URL` | `https://api.pms.example.com/api/v1` |

4. Deploy. SPA routing: file `frontend/public/_redirects` (đã có trong repo).

### CLI (Wrangler)

```bash
cd frontend
npm run build
npx wrangler pages deploy dist --project-name=huyngovn-pms
```

Lần đầu: `npx wrangler login`.

### Kiểm tra sau deploy

- Mở `https://<pages>.pages.dev` → login.
- DevTools → Network: request tới đúng `VITE_API_BASE_URL`, không CORS error.
- Backend: `GET /api/v1/health`

## 4. DNS

| Record | Type | Target |
|--------|------|--------|
| `pms` | CNAME | `<project>.pages.dev` hoặc Pages custom domain |
| `api.pms` | CNAME | Tunnel / load balancer / VPS |

Bật **Full (strict)** SSL khi origin có certificate hợp lệ.

## 5. Seed demo (staging only)

**Không** chạy `seed:tenant --execute` trên production tenant thật. Chỉ staging với `NODE_ENV=development|staging` và tenant demo — xem `docs/seed/PMS-103-README.md`.

## 6. CI GitHub

Workflow `.github/workflows/cloudflare-pages.yml`: deploy frontend **manual** (`workflow_dispatch`) để tránh tốn quota build trên mọi PR.

## Checklist trước go-live

- [ ] JWT secrets production, không commit `.env`
- [ ] `CORS_ORIGINS` = URL frontend production
- [ ] `VITE_API_BASE_URL` build-time trỏ API production
- [ ] Migration đã chạy trên DB production
- [ ] Health + smoke login buyer/supplier
- [ ] Tắt/tách `AI_API_KEY` nếu không dùng FMCG AI trên prod