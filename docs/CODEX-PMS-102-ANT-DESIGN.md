# Codex lane — PMS-102 Ant Design UI/UX redesign

**Owner:** Codex · **Chỉ** `frontend/` (không sửa `backend/`).  
**Jira:** [PMS-102](https://huyngovn.atlassian.net/browse/PMS-102)  
**Đọc theo thứ tự:**

1. **[`docs/specs/PMS-102-design-foundation.md`](./specs/PMS-102-design-foundation.md)** — layout, token map, route table, templates (ưu tiên)
2. [`docs/specs/PMS-102-fe-ant-design-redesign.md`](./specs/PMS-102-fe-ant-design-redesign.md) — tóm tắt VI + MASTER PROMPT §1–§15
3. [`docs/design/FIGMA.md`](./design/FIGMA.md) — frame `18:424`

## Trước khi bắt đầu

1. `git checkout main && git pull origin main`
2. Đọc **foundation** trước, rồi **toàn bộ** master prompt trong file spec.
3. `npm run jira:show -- PMS-102`
4. Một PR FE mở tại một thời điểm — `gh pr list --state open`
5. `npm run build -w frontend` sau mỗi phase.

## Thứ tự phase (bắt buộc)

| # | Việc | Branch |
|---|------|--------|
| 1 | Audit + file findings | `feature/PMS-102-phase-1-audit` |
| 2 | Cài `antd@5`, `ConfigProvider`, theme tokens | `feature/PMS-102-phase-2-antd-tokens` |
| 3 | App shell (Layout, Menu, Breadcrumb) | `feature/PMS-102-phase-3-app-shell` |
| 4 | Migrate pages (PR → PO → approvals → …) | `feature/PMS-102-phase-4-*` |
| 5 | QA trên từng PR | — |

Output Phase 1: commit `docs/specs/PMS-102-phase-1-audit.md` (findings + priority table).

## Ràng buộc (nhắc lại)

- Giữ `frontend/src/api/*`, AuthContext, routes, permission gates.
- Ant Design Table/Form — **không** đổi query/pagination API.
- Không invent endpoint. Không đổi business workflow.

## Priority workflows (sau shell)

1. Procurement & PO (`BuyerPurchaseOrders*`, supplier PO)
2. Approvals (`ApprovalInbox`, `BuyerApprovalsPage`)
3. GRN / goods (`BuyerGoodsReceipts*`)
4. Tables + filters (PR list, sourcing, quotations)
5. Forms (create PR, GRN compose, quotation editor)
6. Dashboard + reports (`BuyerDashboardPage`, `BuyerReportsPage`)

---

## PROMPT — copy-paste cho Codex (bắt đầu Phase 1)

```
Repo: /Users/huy.ngo/Documents/Project/huyngovn-pms
Jira: PMS-102 — npm run jira:show -- PMS-102

BẮT BUỘC ĐỌC TRƯỚC KHI CODE:
  docs/specs/PMS-102-design-foundation.md   ← layout, tokens, route, templates
  docs/specs/PMS-102-fe-ant-design-redesign.md
  docs/design/FIGMA.md (node 18:424)
  docs/CODEX-PMS-102-ANT-DESIGN.md

Lane: CHỈ frontend/. Không sửa backend/, migration, API Nest.

Nhiệm vụ Phase 1 — UI/UX Audit (CHƯA cài antd, CHƯA refactor UI):
1. git checkout main && git pull origin main
2. Branch: feature/PMS-102-phase-1-audit
3. Quét frontend/src: layout, pages buyer/supplier, components/ui, api usage, nav-config
4. Viết docs/specs/PMS-102-phase-1-audit.md gồm:
   - Bảng màn hình (route → file → priority H/M/L → vấn đề chính)
   - Inconsistencies (spacing, tables, forms, states)
   - Đề xuất token Ant Design map từ tokens.css hiện có (nếu có)
   - Thứ tự migrate Phase 4 (nhóm PR)
   - A11y/responsive gaps
5. Không thay đổi code production trừ typo trong doc path nếu cần
6. Commit: PMS-102: Phase 1 UI/UX audit findings
7. Push → gh pr create --base main (title PMS-102: Phase 1 Ant Design audit)
8. Báo URL PR; KHÔNG bắt Phase 2 cho đến khi user/PO merge hoặc yêu cầu tiếp

Sau Phase 1 merge — Phase 2 prompt nằm trong CODEX-PMS-102-ANT-DESIGN.md (cập nhật khi merge).
```

---

## PROMPT — Phase 2 (sau merge Phase 1)

```
Repo: /Users/huy.ngo/Documents/Project/huyngovn-pms
Đọc: docs/specs/PMS-102-fe-ant-design-redesign.md + PMS-102-phase-1-audit.md

Task:
1. Branch feature/PMS-102-phase-2-antd-tokens
2. npm install antd@^5 @ant-design/icons -w frontend
3. Tạo frontend/src/theme/antd-theme.ts + wrap app ConfigProvider (main.tsx hoặc App.tsx)
4. Map màu/spacing/radius enterprise (tham chiếu audit Phase 1)
5. Chưa migrate toàn bộ pages — chỉ chứng minh 1–2 component pilot (ví dụ StatCard hoặc PageHeader) nếu cần
6. npm run build -w frontend && npm run lint -w frontend
7. Commit PMS-102: Add Ant Design 5 theme foundation
8. PR --base main
```

---

## PROMPT — Phase 3 (shell)

```
Đọc master prompt §4 + audit.

Task:
1. Branch feature/PMS-102-phase-3-app-shell
2. Implement AppLayout / AppSidebar / AppHeader dùng Ant Layout + Menu
3. Thay BuyerWorkspaceLayout + SupplierWorkspaceLayout dần — giữ routes, nav-config logic
4. Breadcrumb + PageContainer pattern
5. Giữ NotificationInboxPanel behavior
6. build:fe green → PR
```

---

## Báo cáo khi xong mỗi PR

- Files changed
- UX problems solved
- `npm run build -w frontend` / lint
- Screens smoke-tested (buyer + supplier login paths)
- Việc còn lại cho phase sau