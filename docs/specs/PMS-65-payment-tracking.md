# PMS-65 — Payment Tracking (spec snapshot)

**Issue:** PMS-65 — https://huyngovn.atlassian.net/browse/PMS-65  
**Frozen at:** 2026-11-20 (branch `feature/PMS-65-payment-tracking`)

## Scope

Payment requests against submitted supplier invoices; partial/full pay; sum posted ≤ invoice total.

## API

| Method | Path |
|--------|------|
| POST | `/supplier-invoices/:id/payment-requests` |
| POST | `/payment-requests/:id/post` |
| GET | `/supplier-invoices/:id/payment-requests` |
| GET | `/payment-requests/:id` |

**Migration:** `1731994200000-PaymentRequest.ts`

## AC → verification

| Criterion | Verification |
|-----------|--------------|
| No overpayment | e2e 400 |
| Idempotent post | e2e |
| Outstanding on GET invoice payments | e2e partial pay |