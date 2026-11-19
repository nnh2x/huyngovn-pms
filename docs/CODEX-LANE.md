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
| Budget engine | **PMS-37 → PMS-40** | **Codex** | Chuỗi liền mạch; một PR/lần |
| Approval backend | **PMS-41 → PMS-43** | Cursor | Sau khi PMS-40 merge |
| Approval UI | **PMS-44** | Codex | `frontend/`, ít đụng migration |
| PR hardening | **PMS-45 → PMS-48** | Cursor | PMS-36 đã có skeleton PR |
| RFQ → PO | **PMS-49 → PMS-59** | Xen kê Codex/Cursor | Mỗi ticket một PR, thống nhất lượt merge |
| Fulfillment / invoice | **PMS-60 → PMS-69** | Codex hoặc Cursor | |
| Reporting / notify / test | **PMS-70 → PMS-74** | Codex | PMS-74 mở rộng e2e/docs |

**Tránh:** Codex và Cursor cùng làm PMS-37–40 song song trên hai branch — conflict migration chắc chắn.

## Codex có thể làm song song (không cần merge ngay)

- Bổ sung unit test cho `budget-availability`, `purchase-requisitions`
- Draft UI PMS-44 trên branch riêng, rebase sau khi PMS-41–43 lên `main`
- Cập nhật `docs/BACKLOG-HANDOFF.md` sau mỗi merge

---

## Trạng thái giao việc (cập nhật thủ công)

**Cập nhật:** 2026-11-20 · `origin/main` → `82f29b3` (PMS-39 #28)

| Ticket | Owner | PR | Trạng thái |
|--------|-------|-----|------------|
| PMS-37 | Codex | [#26](https://github.com/nnh2x/huyngovn-pms/pull/26) | Done (main) |
| PMS-38 | Codex | [#27](https://github.com/nnh2x/huyngovn-pms/pull/27) | Done (main) |
| PMS-39 | Codex | [#28](https://github.com/nnh2x/huyngovn-pms/pull/28) | Done (main) |
| **PMS-40** | **Codex** | — | **Tiếp theo** — lane budget; không PR mở |
| PMS-41–43 | Cursor | — | Chờ **PMS-40** merge |
| PMS-44 | Codex | — | FE approval inbox; sau PMS-41–43 API |

### Budget engine (Codex PMS-37→40)

```
PMS-37 ████ Done (#26)
PMS-38 ████ Done (#27)
PMS-39 ████ Done (#28)
PMS-40 ░░░░ Tiếp theo (migration kế: `1731992300000`)
```

**PR feature mở:** không — có thể queue **PMS-40** tuần tự.

**Frontend:** vẫn shell; PMS-44+ chưa bắt đầu (làm tuần tự sau approval BE).