# FMCG demo data (AI) — tách khỏi e2e-smoke

**Tenant UUID:** `f1c8e7d6-5b4a-493f-9e2d-1a0b9c8d7e6f`  
**Slug:** `pms-fmcg-ai-v1`  
**Buyer demo:** `fmcg-buyer@pms.demo` / `SecurePass123!`

## Khi nào dùng

- Demo / gọi **API AI** + master data **FMCG VN**, số VND thật, không label `E2E`, `test.local`, v.v.
- **Không** dùng `pms-full-e2e-v1` (tenant procurement smoke) cho AI.

## CLI

```bash
cd backend
# Cần AI_API_KEY, AI_BASE_URL, AI_MODEL trong .env

npm run seed:fmcg-ai -- --dry-run --item-count=12
npm run seed:fmcg-ai -- --execute --force --item-count=12 --hint="đồ uống, bánh kẹo"

# Không gọi AI (dữ liệu FMCG VN cố định, số VND thật)
npm run seed:fmcg-ai -- --execute --force --use-fixture
```

Gọi AI có thể mất **>30s** — backend tự dùng timeout 120s cho FMCG. Có thể tăng thêm `AI_TIMEOUT_MS=120000` trong `.env`.

Lần đầu chạy script cần `--dry-run` hoặc `--execute` (không chạy bare `yarn seed:fmcg-ai`).

Artifacts: `backend/seed-artifacts/fmcg-ai-dataset.json`

## HTTP API (JWT buyer hoặc platform_admin)

| Method | Path | Mô tả |
|--------|------|--------|
| POST | `/api/v1/ai/fmcg/dataset/generate` | Sinh JSON, validate, **không** ghi DB |
| POST | `/api/v1/ai/fmcg/dataset/apply` | Ghi categories, UOM, items vào tenant |

Apply body ví dụ:

```json
{
  "tenantId": "f1c8e7d6-5b4a-493f-9e2d-1a0b9c8d7e6f",
  "generate": { "itemCount": 12, "hint": "FMCG miền Nam" }
}
```

Hoặc truyền `dataset` từ bước generate.

Giá tham chiếu nằm trong `item_masters.technical_specs.referenceUnitPriceVnd`; KPI tổng hợp trong `dataset.kpis`.

## Đóng PMS-103 (scenario `fmcg-ai-v1`)

Cùng một lệnh registry + coverage + `document-chain.json` + đối soát budget:

```bash
npm run seed:tenant -- --execute --scenario=fmcg-ai-v1 --allow-bootstrap --force
```

Chuỗi nghiệp vụ: fixture master → NCC liên kết → PR approved → RFQ → báo giá → PO issue → giao hàng → GRN → hóa đơn NCC (match). Scenario `partial-fulfillment`: giao/ nhận một phần, goods return, thanh toán một phần.

### Volume (100 SKU / 100 dòng PR / ~100 PR nháp)

```bash
# Một lệnh — scenario `fmcg-volume-v1`
npm run seed:tenant -- --execute --scenario=fmcg-volume-v1 --allow-bootstrap --force

# Tuỳ chỉnh từng phần
npm run seed:fmcg-ai -- --execute --use-fixture --item-count=100
PMS_FMCG_PR_LINE_COUNT=100 PMS_FMCG_EXTRA_DRAFT_PRS=99 npm run fmcg:e2e

# Hoặc qua seed:tenant
npm run seed:tenant -- --execute --scenario=fmcg-ai-v1 --item-count=100 --pr-lines=50 --extra-draft-prs=25 --force
```  
Login: `fmcg-buyer@pms.demo` / `SecurePass123!`

**Chưa trong FMCG e2e:** PO phát hành, GRN, hóa đơn (giữ `full-procurement` cho đường dài đó).