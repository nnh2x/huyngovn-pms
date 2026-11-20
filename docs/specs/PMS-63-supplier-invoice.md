# PMS-63 — Supplier Invoice (spec snapshot)

**Issue:** PMS-63 — https://huyngovn.atlassian.net/browse/PMS-63  
**Frozen at:** 2026-11-20 (branch `feature/PMS-63-supplier-invoice`)

## Scope (in / out)

**In scope:**

- Supplier creates invoice against issued PO (header/lines, tax).
- Unique `(supplier_tenant_id, supplier_invoice_number)`.
- Draft → submit; buyer list/get; idempotent create.

**Out of scope:** attachment upload (nullable `stored_document_id` only); payment matching.

## API & data

| Method | Path | Notes |
|--------|------|-------|
| POST | `/purchase-orders/:id/supplier-invoices` | Supplier |
| POST | `/supplier-invoices/:id/submit` | Supplier |
| GET | `/purchase-orders/:id/supplier-invoices` | Buyer |
| GET | `/supplier-invoices/:id` | Buyer / supplier |

**Migration:** `1731994000000-SupplierInvoice.ts`

## Acceptance criteria → verification

| # | Criterion | Verification |
|---|-----------|--------------|
| 1 | Duplicate supplier invoice number | e2e 409 |
| 2 | Idempotent create | e2e |
| 3 | Tenant/role isolation | e2e 403 |