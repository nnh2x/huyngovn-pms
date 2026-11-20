# PMS-89 — FE-14 Approval inbox API (spec snapshot)

**Issue:** [PMS-89](https://huyngovn.atlassian.net/browse/PMS-89)  
**Frozen at:** 2026-11-20 (branch `feature/PMS-89-fe-approval-inbox`)  
**Figma:** file `WSo5AAyaBBgDAkOQYkkxtM`, node `15:432` (Content / Approval inbox)

## Scope (in)

- Buyer `/buyer/approvals` — Enterprise v2 layout (utility bar via BuyerWorkspaceLayout).
- Wire `GET /approval-instances/tasks/inbox`, instance detail, events, `POST .../approve|reject|return`.
- Master-detail: task table + decision panel (Figma 17:436).

## Out of scope

- Delegation UI (`POST .../delegate`), history feed from audit API.
- Document deep-link enrichment beyond PR path.

## Acceptance criteria → verification

| # | Criterion | Verification |
|---|-----------|--------------|
| 1 | Inbox loads from API for signed-in buyer | Manual login + e2e-created approver user |
| 2 | Approve/reject/return refresh queue | Action on pending PR task |
| 3 | Layout matches Figma 15:432 patterns | Visual check |
| 4 | `npm run build -w frontend` green | CI |