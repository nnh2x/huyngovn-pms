# PMS-47 — PR Budget & Approval Integration (spec snapshot)

**Frozen at:** 2026-11-20 · branch `feature/PMS-46-48-pr-lifecycle`

## Scope

- On submit: budget reserve (existing) + create approval instance (`purchase_requisition`).
- `approvalInstanceId`, `approvalStatus` on PR; sync on read.
- Approval rejected/returned → release budget + PR terminal/returned state.

## AC → verification

| AC | Verification |
|----|----------------|
| PR/approval consistent | e2e submit + approve + get |
| Resubmit safe | e2e return + revise |