# PMS-90 — FE-15 Sourcing & supplier quotations (spec snapshot)

**Issue:** [PMS-90](https://huyngovn.atlassian.net/browse/PMS-90)  
**Frozen at:** 2026-11-20 (`feature/PMS-90-fe-sourcing-api`)

## Scope

- Buyer `/buyer/sourcing` — list `GET /sourcing-events`, Figma table pattern, mocks via `VITE_USE_MOCKS`.
- Supplier `/supplier/invitations` — inbox, accept/decline.
- Supplier `/supplier/quotations` — `GET /supplier-quotations/mine`, submit draft.

## BE (minimal list support)

- `GET /sourcing-events` paginated (buyer).
- `GET /supplier-quotations/mine` (supplier).

## AC → verification

| # | Criterion | Verification |
|---|-----------|--------------|
| 1 | Buyer sees tenant sourcing events | API list + table |
| 2 | Supplier inbox accept/decline | Manual / e2e flow |
| 3 | Supplier sees own quotations | GET mine |
| 4 | Build green | `npm run build -w frontend` + `npm run build:be` |