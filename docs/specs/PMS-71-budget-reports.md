# PMS-71 — Budget reports (spec snapshot)

**Branch:** `feature/PMS-67-71-po-cancel-budget-reports`

## API

| Endpoint | Purpose |
|----------|---------|
| `GET /budget-reports/summary?fiscalPeriodId=` | Per-account allocated, reserved, committed, consumed (actual), available |
| `GET /budget-reports/ledger?budgetAccountId&createdFrom&createdTo` | Ledger drilldown |

## FE

`/buyer/budget` — Summary tab + Ledger tab, period filter, CSV export.

## AC → verification

| AC | Verification |
|----|----------------|
| Reconcile with accounts | summary matches budget account balances |
| Period filter | fiscalPeriodId query |
| Drilldown | ledger tab + account filter |
| Export | CSV download |