# PMS-62 — Goods Return (spec snapshot)

**Issue:** PMS-62 — https://huyngovn.atlassian.net/browse/PMS-62  
**Frozen at:** 2026-11-20 (branch `feature/PMS-62-goods-return`)

## Scope (in / out)

**In scope:**

- Return request from posted GRN; lines tie to PO line + GRN line.
- Submit return; supplier respond (accept/reject); timeline events.
- Returned qty ≤ eligible (posted GRN accepted − prior submitted returns).

**Out of scope:** budget ledger reversal; full credit note workflow.

## API & data

| Method | Path | Notes |
|--------|------|-------|
| POST | `/goods-receipts/:id/goods-returns` | Buyer draft |
| POST | `/goods-returns/:id/submit` | Buyer submit |
| POST | `/goods-returns/:id/supplier-response` | Supplier |
| GET | `/purchase-orders/:id/goods-returns` | List |
| GET | `/goods-returns/:id` | Detail |
| GET | `/goods-returns/:id/events` | Timeline |

**Migration:** `1731993900000-GoodsReturn.ts`

## Acceptance criteria → verification

| # | Criterion | Verification |
|---|-----------|--------------|
| 1 | No over-return | e2e 400 |
| 2 | Idempotent submit | e2e |
| 3 | Supplier response auditable | e2e events |