# PMS UI Agent (Playwright)

Agent tự **mở trình duyệt**, đăng nhập, **đi hết menu buyer/supplier** và **click** các nút an toàn (Create, Refresh, Open, …) để kích hoạt UI và sinh tương tác — phù hợp demo, QA smoke UI, quay video.

> **Không phải LLM vision** trong v1: logic dùng heuristic (role/name) + tour có script. Dữ liệu nặng vẫn nên có từ `npm run e2e:smoke` hoặc `bootstrap`.

## Chuẩn bị

1. `npm run db:up && npm run db:migrate`
2. Backend: `npm run dev:be`
3. Frontend: `npm run dev:fe`
4. Cài agent: `npm install` (tại root đã có workspace `@pms/ui-agent`)
5. Chromium: `npm run ui-agent:install -w @pms/ui-agent`

## Biến môi trường

| Biến | Mặc định |
|------|----------|
| `PMS_FE_URL` | `http://localhost:5173` |
| `PMS_API_URL` | `http://localhost:3000/api/v1` |
| `PMS_BUYER_EMAIL` / `PMS_BUYER_PASSWORD` | (bắt buộc trừ khi dùng bootstrap) |
| `PMS_SUPPLIER_EMAIL` / `PMS_SUPPLIER_PASSWORD` | optional (supplier tour) |
| `PMS_TENANT_ID` | UUID tenant (cho Register trong bootstrap) |
| `DB_*` | giống `backend/.env` (bootstrap tạo tenant) |
| `PMS_AGENT_HEADLESS` | `true` — set `false` để xem bot click |
| `PMS_AGENT_SLOW_MS` | `400` — delay giữa các bước |

## Tự động test (CI / local)

```bash
# Cần BE (:3000) + FE (:5173 hoặc preview :4173) đang chạy
npm run test:ui
```

- Tự **đợi** `/api/v1/health` + frontend.
- Nếu chưa có `.credentials.local.json` → gọi **bootstrap** (trừ khi `PMS_UI_TEST_BOOTSTRAP=0`).
- **Login** buyer + supplier, mở **tất cả route** sidebar; exit code `1` nếu trang lỗi / React crash.

GitHub Actions: workflow **PMS UI Smoke (Playwright)** (`pms-ui-smoke.yml`) chạy trên PR + manual.

## Lệnh (từ root monorepo)

```bash
# Tạo tenant DB + đăng ký buyer/supplier (ghi tools/ui-agent/.credentials.local.json)
npm run ui-agent:bootstrap

# Full data lifecycle (API) — chạy trước nếu cần PO/GRN đầy đủ
npm run e2e:smoke

# Chế độ EXPLORER — duyệt menu + click nút an toàn
npm run ui-agent -- explore --portal buyer

# Chế độ TOUR — luồng có script (login → PR list → create form → approvals …)
npm run ui-agent -- tour --portal buyer

# Cả buyer + supplier
npm run ui-agent -- explore --portal all
```

Artifact: `tools/ui-agent/artifacts/<timestamp>/` (screenshot + `journal.jsonl`).

## Mở rộng AI (LLM)

Có thể gắn thêm bước đọc accessibility snapshot + gọi model chọn action — hook tại `src/explorer.ts` (`planNextAction`). v1 giữ heuristic để chạy offline, không cần API key.