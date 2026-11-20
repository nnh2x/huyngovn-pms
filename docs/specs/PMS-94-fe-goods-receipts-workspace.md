# PMS-94 — FE-19 Goods receipts workspace (spec snapshot)

**Issue:** [PMS-94](https://huyngovn.atlassian.net/browse/PMS-94)  
**Branch:** `feature/PMS-94-fe-lane-close` (includes PMS-93, CI prettier, supplier shell)

## Scope

- `GET /goods-receipts` paginated (buyer).
- Buyer `/buyer/goods-receipts` + `/:id` read-only.
- `SupplierWorkspaceLayout` (utility bar parity).
- Backend eslint/prettier — unblocks CI on FE PRs.

## Out of scope

- GRN create/post UI; invoice matching.

## AC → verification

| # | Criterion | Verification |
|---|-----------|--------------|
| 1 | GRN list API | e2e `goods-receipts-list` |
| 2 | Buyer table + detail | UI + GET by id |
| 3 | Supplier shell | layout wrap |
| 4 | CI lint | `npm run lint:be` |