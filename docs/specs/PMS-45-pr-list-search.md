# PMS-45 — PR List & Search (spec snapshot)

**Frozen at:** 2026-11-20 · branch `feature/PMS-45-pr-list-search`

## Scope

- `GET /api/v1/purchase-requisitions` paginated list (tenant-scoped).
- Filters: `status`, `requesterUserId`, `orgUnitId` (via line → budget account → cost center org), `createdFrom`/`createdTo`, `q` (document number).
- Row fields: header + `totalAmount` (sum lines), `budgetStatus` (`none` | `reserved` | `released`).

## AC → verification

| AC | Verification |
|----|----------------|
| Pagination tenant scope | e2e list + supplier 403 |
| Accurate totals | unit/enrichment + e2e |
| Department filter | e2e with org-linked cost center |