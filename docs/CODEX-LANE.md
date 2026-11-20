# Lane giao cho Codex (copy-paste prompt)

Đọc thêm: `AGENTS.md`, `docs/BACKLOG-HANDOFF.md`.

## Quy tắc chung

1. **Chỉ một PR feature mở** lên `main` tại một thời điểm — trước khi tạo PR: `gh pr list --state open`
2. Luôn `git pull origin main` trước khi branch mới
3. Migration timestamp **+100000** so với file mới nhất trong `backend/src/database/migrations/`
4. Xong ticket: `npm run build:be && npm run test:be && npm run e2e:smoke`
5. Commit `PMS-xxx: ...`, `gh pr create --base main`, **không push** nếu đã có PR khác đang open (trừ khi user chỉ định)

---

## Prompt mẫu — Codex làm PMS-37 (một ticket)

```
Repo: /Users/huy.ngo/Documents/Project/huyngovn-pms
Jira: PMS-37 Commit PO Budget — đọc: npm run jira:show -- PMS-37

Context main:
- purchase-requisitions + pr_budget_reservations (PMS-36)
- budget-availability (reserved/committed/consumed trên budget_accounts)
- money.ts helpers ở backend/src/common/money.ts

Task:
1. git checkout main && git pull origin main
2. Branch feature/PMS-37-commit-po-budget
3. Implement tối thiểu theo Jira: commit budget khi PO được tạo/issue (entities + migration 1731992000000*, module Nest, tenant scope, audit)
4. Tích hợp với reserved/committed; e2e smoke thêm check ngắn
5. Test xanh → commit → push → gh pr create --base main
6. Báo URL PR; không bắt đầu PMS-38 cho đến khi user xác nhận PR đã merge
```

---

## Gợi ý chia lane (Cursor ↔ Codex)

| Lane | Ticket | Ai | Ghi chú |
|------|--------|-----|---------|
| **UI/UX Figma** | **PMS-87 → PMS-91** | **Codex** | `docs/CODEX-UI-HANDOFF.md` · chỉ `frontend/` |
| Backend PO/fulfillment | **PMS-58–61** (+ #46) | **Cursor** | Một PR BE; Codex **PMS-91** sau merge |
| Budget engine | **PMS-37 → PMS-40** | Codex | Done |
| Approval backend | **PMS-41 → PMS-43** | Cursor | Done |
| Approval UI | **PMS-44 / PMS-89** | Codex | Wire inbox trong PMS-89 |
| PR hardening | **PMS-45 → PMS-48** | Cursor | |
| RFQ → PO BE | **PMS-49 → PMS-59** | Cursor | |
| Fulfillment BE | **PMS-60 → PMS-69** | Cursor | |
| Reporting / notify / test | **PMS-70 → PMS-74** | Codex | |

**Tránh:** Codex và Cursor cùng làm PMS-37–40 song song trên hai branch — conflict migration chắc chắn.

## Codex có thể làm song song (không cần merge ngay)

- Bổ sung unit test cho `budget-availability`, `purchase-requisitions`
- Draft UI PMS-44 trên branch riêng, rebase sau khi PMS-41–43 lên `main`
- Cập nhật `docs/BACKLOG-HANDOFF.md` sau mỗi merge

---

## Trạng thái giao việc (cập nhật thủ công)

**Cập nhật:** 2026-11-20 · BE **PR [#46](https://github.com/nnh2x/huyngovn-pms/pull/46)** open (Cursor)

| Ticket | Owner | PR | Trạng thái |
|--------|-------|-----|------------|
| PMS-75 (Epic) | Codex | [#40](https://github.com/nnh2x/huyngovn-pms/pull/40) | Scaffold on main |
| **PMS-87** | **Codex** | — | **Bắt đầu** — Figma tokens/shell |
| PMS-88 | Codex | — | Auth + PR API |
| PMS-89 | Codex | — | Approval inbox API |
| PMS-90 | Codex | — | Sourcing + quotations |
| PMS-91 | Codex | — | PO/fulfillment UI · sau #46 |
| PMS-86 | Codex | — | Umbrella · đóng khi 87–91 xong |
| PMS-46…61 | Cursor | #46 | BE stack |

### Budget engine (Codex PMS-37→40)

```
PMS-37 ████ Done (#26)
PMS-38 ████ Done (#27)
PMS-39 ████ Done (#28)
PMS-40 ░░░░ Tiếp theo (migration kế: `1731992300000`)
```

**PR feature mở:** không — có thể queue **PMS-40** tuần tự.

**Frontend:** Codex lane **PMS-87→91** — copy prompt từ `docs/CODEX-UI-HANDOFF.md`.

---

## Prompt nhanh — giao Codex UI (PMS-87)

```
Repo: /Users/huy.ngo/Documents/Project/huyngovn-pms
Đọc: docs/CODEX-UI-HANDOFF.md + docs/design/FIGMA.md
Jira: PMS-87 (rồi 88→91 tuần tự)
Không sửa backend. PR FE chỉ mở khi không conflict rule 1 PR (hoặc sau merge #46).
Bắt đầu: feature/PMS-87-figma-tokens-shell
```