# PMS backlog — handoff (cập nhật để làm tiếp)

**Cập nhật:** 2026-11-20  
**Jira:** https://huyngovn.atlassian.net — project **PMS**

## Trạng thái nhanh

| Mục | Giá trị |
|-----|---------|
| **Task PMS-16 … PMS-101** | **Done** |
| **Epic còn To Do** | PMS-12, PMS-14, PMS-15 (con đều Done — có thể đóng epic) |
| **`origin/main`** | `e9163f7` (PR #72 — PMS-72–74) |
| **PR mở** | Không (sau merge inbox FE) |
| **Migration mới nhất** | `1731994400000-InAppNotification.ts` → lần sau **`1731994500000`** |
| **FE** | Portal buyer/supplier live API; inbox bell wired (PMS-73 FE) |

## Việc tiếp theo (gợi ý)

1. **PMS-102** — Codex: Ant Design redesign — **đọc full prompt** `docs/specs/PMS-102-fe-ant-design-redesign.md` + `docs/CODEX-PMS-102-ANT-DESIGN.md`.
2. Postgres local: `npm run db:up` rồi `npm run db:migrate`.
3. Hardening: email/push notifications, preferences, perf tests (ngoài scope PMS-106).

## Quy trình (lặp lại mỗi ticket)

1. `git checkout main && git pull origin main`
2. `npm run jira:show -- PMS-xxx` + Confluence FRD/SRS → `docs/specs/PMS-xxx-*.md`
3. Branch: `feature/PMS-xxx-short-title`
4. Implement + `npm run build:be && npm run test:be && npm run e2e:smoke`
5. Commit `PMS-xxx: ...` → push → `gh pr create --base main`
6. Squash merge + Jira Done

## Lệnh hữu ích

```bash
cd /Users/huy.ngo/Documents/Project/huyngovn-pms
git pull origin main
npm run db:up && npm run db:migrate
npm run test:security
npm run e2e:smoke
```