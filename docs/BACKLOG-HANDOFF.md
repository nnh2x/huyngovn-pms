# PMS backlog — handoff (cập nhật để làm tiếp)

**Cập nhật:** 2025-11-20  
**Jira:** https://huyngovn.atlassian.net — project **PMS**

## Trạng thái nhanh

| Mục | Giá trị |
|-----|---------|
| **Done (Task)** | PMS-16 … **PMS-36** (21 task) |
| **Tiếp theo** | **PMS-37** — Commit PO Budget |
| **`origin/main`** | `4fc108c` (PR #25) |
| **PR mở** | Không |
| **Migration mới nhất** | `1731991900000-PrBudgetReservation.ts` → lần sau dùng **`1731992000000`** |

## Quy trình (lặp lại mỗi ticket)

1. `git checkout main && git pull origin main`
2. `npm run jira:show -- PMS-xxx` (hoặc MCP Jira)
3. Branch: `feature/PMS-xxx-short-title`
4. Implement: entity + migration (+1e5 timestamp), module Nest, `app.module.ts` (SQLite entities), `data-source.ts`, e2e smoke tối thiểu
5. `npm run build:be && npm run test:be && npm run e2e:smoke`
6. Commit: `PMS-xxx: ...` → push → `gh pr create --base main`
7. Chờ **PMS PR Bot** squash merge + Jira Done — **một PR tại một thời điểm**

## Đã có trên `main` (gần đây)

| Key | Module / ghi chú | PR |
|-----|------------------|-----|
| PMS-32 | `cost-centers` | #19 |
| PMS-33 | `budget-accounts`, policy resolve | #20 |
| PMS-34 | `budget-allocation`, ledger điều chỉnh | #22 |
| PMS-35 | `budget-availability` | #23 |
| PMS-36 | `purchase-requisitions`, `pr_budget_reservations` | #25 |

## Lộ trình còn lại (To Do)

- **PMS-37–40:** budget commit / consume / release / ledger bất biến  
- **PMS-41–44:** approval workflow (+ UI PMS-44 nếu cần)  
- **PMS-45–48:** PR list/search & lifecycle (một phần đã có ở PMS-36 — đọc Jira trước khi trùng code)  
- **PMS-49–55:** RFQ/RFP → award  
- **PMS-56–59:** PO  
- **PMS-60–65:** fulfillment, invoice, payment  
- **PMS-66–69:** PO amend/cancel  
- **PMS-70–74:** dashboard, reports, audit, notification, test harness  

## Lệnh hữu ích

```bash
cd /Users/huy.ngo/Documents/Project/huyngovn-pms
git pull origin main
npm run jira:show -- PMS-37
npm run db:migrate -w backend   # Postgres local sau merge
```

## Ghi chú

- PR trùng đã đóng: #21 (PMS-33), #24 (PMS-35).  
- Agent nền: có thể resume pipeline từ PMS-37 nếu cần grind tiếp.

**Mai bắt đầu:** PMS-37 trên `main` mới nhất, không mở ticket song song.