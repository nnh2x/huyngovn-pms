# PMS-45 — PR list filters & export (FE)

**Issue:** PMS-45 (backend list filters) + PMS-86 (remove mock list paths)

## Scope

- Wire `orgUnitId`, `createdFrom`, `createdTo` on PR list.
- Client CSV export for current filter (up to 500 rows).
- Drop `useMocks` branches on buyer/supplier list pages (API-only).

## AC → verification

| AC | Verification |
|----|----------------|
| Date / org filters | PR list API query params change results |
| Export | Downloads CSV with document, status, amounts |
| No mock lists | `VITE_USE_MOCKS` does not swap list data |
| Build | `npm run build:fe` |