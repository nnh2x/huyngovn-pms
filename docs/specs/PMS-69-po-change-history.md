# PMS-69 — PO cancel/amend audit history (spec snapshot)

**Issue:** PMS-69 — https://huyngovn.atlassian.net/browse/PMS-69  
**Frozen at:** 2026-11-20 (branch `feature/PMS-69-po-change-history`)

## Scope

Read-only PO change traceability: issued versions, amendments (baseline vs proposed lines), amendment events, cancellation, budget releases tied to PO commitments.

## API

| Method | Path | Notes |
|--------|------|-------|
| GET | `/purchase-orders/:id/change-history` | Buyer/admin; supplier sees redacted budget |
| GET | `/purchase-orders/amendments/:amendmentId/events` | Amendment event log |

## Verification

| AC | Check |
|----|-------|
| Old/new line values on amend | `change-history.amendments[].lines` |
| Budget delta | `budgetReleases` + amendment totals |
| Timeline ordering | e2e GET after amend |