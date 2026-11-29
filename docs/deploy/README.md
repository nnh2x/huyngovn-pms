# Deploy PMS lên cloud (Supabase + API + Cloudflare Pages)

Thứ tự: **DB → migration → backend public → frontend** (build-time trỏ API).

## 1. Database — Supabase

1. Project Supabase → **Settings → Database → Connection string → Session pooler** (copy URI).
2. URI đúng dạng: user `postgres.<project-ref>`, host `aws-1-<region>.pooler.supabase.com`, port **6543** (hoặc đúng như Dashboard).
3. **Không** dùng direct `db.*.supabase.co:5432` trên mạng IPv4.

Migration (một lần, từ máy local hoặc CI):

```bash
cd backend
# .env: DATABASE_URL=...  DB_SSL=true
yarn migration:run
```

## 2. Backend API (Docker)

Image build từ **root repo** (không chỉ `backend/`):

```bash
docker build -f backend/Dockerfile -t pms-backend .
```

### Render (khuyến nghị nhanh)

1. [render.com](https://render.com) → **New → Web Service** → connect repo.
2. **Docker** → Dockerfile path: `backend/Dockerfile`, context: `.` (repo root).
3. **Environment** (Production):

   | Biến | Ghi chú |
   |------|---------|
   | `NODE_ENV` | `production` |
   | `PORT` | `3000` (Render tự inject `PORT`; Nest đọc `process.env.PORT`) |
   | `DATABASE_URL` | URI pooler Supabase |
   | `DB_SSL` | `true` |
   | `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | ≥32 ký tự, random |
   | `CORS_ORIGINS` | URL frontend, ví dụ `https://huyngovn-pms.pages.dev` |
   | `CORS_ORIGINS` | có custom domain: `https://pms.tenmien.com` |

4. Deploy → lấy URL public, ví dụ `https://pms-api.onrender.com`.
5. Smoke: `curl https://pms-api.onrender.com/api/v1/health`

Repo có `render.yaml` (Blueprint) — có thể **New → Blueprint** nếu muốn cấu hình từ file.

### Railway / Fly / VPS

Cùng Dockerfile; set env như bảng trên. Không commit `.env`.

## 3. Frontend — Cloudflare Pages

### Lần đầu (Dashboard)

1. **Workers & Pages → Create → Pages → Connect Git**.
2. Build: `npm ci && npm run build:fe`, output `frontend/dist`.
3. Biến Production: `VITE_API_BASE_URL=https://<api-host>/api/v1` (URL backend bước 2).

Chi tiết: [cloudflare.md](./cloudflare.md).

### GitHub Actions (manual)

Secrets repo: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `VITE_API_BASE_URL`.

```bash
gh workflow run cloudflare-pages.yml
```

### CLI

```bash
cd frontend
VITE_API_BASE_URL=https://<api-host>/api/v1 npm run build
npx wrangler pages deploy dist --project-name=huyngovn-pms
```

## 4. Nối lại CORS + build

Sau khi có URL Pages (`https://xxx.pages.dev`):

1. Backend: `CORS_ORIGINS=https://xxx.pages.dev` (không slash cuối).
2. Rebuild/redeploy frontend nếu đổi `VITE_API_BASE_URL`.

## 5. Checklist

- [ ] Migration chạy xong trên Supabase
- [ ] API health OK
- [ ] Frontend login, Network không CORS
- [ ] JWT secrets production
- [ ] Không `seed:tenant --execute` trên prod

## Lưu ý `.env`

| Biến | Ý nghĩa |
|------|--------|
| `DATABASE_URL` | Supabase pooler (app + migration) |
| `DB_SSL=true` | Bắt buộc với Supabase |
| `DB_HOST`… | Chỉ khi **không** có `DATABASE_URL` (local Docker) |

User pooler `postgres.<ref>` chỉ trong **URI**, không gán vào `DB_USERNAME` khi `DB_HOST=localhost`.