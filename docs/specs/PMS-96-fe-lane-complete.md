# PMS-96 — FE-21 Close buyer placeholders (spec snapshot)

**Issue:** [PMS-96](https://huyngovn.atlassian.net/browse/PMS-96)

## Scope

- Sourcing event detail (overview, comparison, evaluation, award).
- Evaluation + quotation comparison hubs (nav → event tabs).
- GRN draft create on PO detail; post on GRN detail.
- Budget ledger, buyer suppliers, reports (dashboard KPIs).
- Supplier dashboard live counts.

## Out of scope

- RFQ create, award edit/approve UI, quotation editor, invite supplier form.

## AC → verification

| # | Area | Verification |
|---|------|--------------|
| 1 | Sourcing detail | Tabs load APIs |
| 2 | Hubs | List + deep links |
| 3 | GRN create/post | POST goods-receipts + post |
| 4 | Budget/suppliers/reports | GET APIs |
| 5 | Build | CI frontend |