# PMS-41 — Approval Workflow Definitions (spec snapshot)

**Issue:** PMS-41 — https://huyngovn.atlassian.net/browse/PMS-41  
**Frozen at:** 2026-11-20 — branch `feature/PMS-41-approval-workflow-definitions`

## Scope (this PR)

- Versioned workflow **definitions** (draft / active / retired) per tenant.
- Document types: `purchase_requisition`, `purchase_order`, `budget_adjustment`, `cancellation`.
- Match filters: optional `orgUnitId`, `costCenterId`, `minAmount`, `maxAmount`.
- Steps: `stepIndex` (sequential tiers); same index = **parallel** approvers.
- Deterministic `match` API; activate retires prior active same `(tenant, name, documentType)`.
- **Out of scope:** instances/tasks (PMS-42), actions (PMS-43), UI (PMS-44).

## AC → verification

| # | Criterion | Verification |
|---|-----------|--------------|
| 1 | Sequential/parallel rules in stored steps | unit + create API |
| 2 | Threshold matching deterministic | `match-workflow.spec.ts` |
| 3 | Versioned configuration | `new-version` + `activate` |
| 4 | Tenant/RBAC + audit | e2e smoke `approval-workflow-definitions` |