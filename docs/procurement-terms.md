# Procurement Terms (Payment Terms & Delivery Terms) — Delivery Notes

Implements `backend/tasks/new.md`: configurable payment/delivery terms reused across
**Master Data → RFQ → Supplier Quotation → Negotiation → Award → Purchase Order**, multi-tenant,
no hard-coded business values, no new RBAC, existing flows unchanged when terms are not configured.

## Business workflow

1. **Master Data → Procurement Terms → Payment Terms / Delivery Terms** (Buyer portal).
   Payment/shipping **methods** are master data too (seeded per tenant on first list:
   Bank Transfer, T/T, L/C, Cash, Cheque, Other / Road, Sea, Air, Rail, Express,
   Supplier Delivery, Buyer Pickup, Multimodal). Example terms are seeded when a tenant has none:
   `NET30` (default), `NET60`, `ADV30-70`, `COD`; `STD15` (default), `EXPRESS`, `PICKUP`.
2. **RFQ creation**: buyer picks payment/delivery terms (tenant default preselected), sets
   required / negotiable / allow-deviation flags, and may override the delivery term per line.
   At publish the full terms are **snapshotted** onto the event (and per-line delivery snapshot);
   later master-data changes never mutate issued RFQs.
3. **Supplier quotation**: supplier sees the requested terms, responds Accept / Propose deviation /
   Reject per term type (with proposed term, custom payment schedule, lead time / partial-delivery
   proposals and remarks). Drafts may be saved incomplete; **submit is gated** when the RFQ marks a
   response required, when a deviation is proposed against `allowDeviation = false`, when a negotiated
   term revision is still pending, and when shipping fees are charged although the agreed terms say
   shipping is free / included in the item price.
4. **Negotiation**: buyer proposes term values per round (payment term, payment schedule, lead time,
   …) as new `negotiation_term_revisions` rows (history is never overwritten); supplier accepts,
   rejects, or counters each revision. Original submitted terms stay intact.
5. **Award**: approval is blocked while required terms are unanswered or revisions are still pending.
6. **Purchase Order**: created from the award, each PO inherits the **agreed** terms snapshot
   (accepted negotiation revisions applied over the supplier response) plus a human-readable
   `paymentTerms` summary (e.g. `NET30 — 30% Advance / 70% Balance`). Multi-supplier awards create
   one PO per supplier with that supplier's agreed terms — no cross-copying of shipping costs.

## ERD (logical)

```text
Master Data
├── payment_methods            (tenant_id, code) UNIQUE
├── payment_terms              (tenant_id, code) UNIQUE, one is_default per tenant (partial unique index)
│   └── payment_term_schedules (payment_term_id, sequence) UNIQUE, cascade delete
├── shipping_methods           (tenant_id, code) UNIQUE
└── delivery_terms             (tenant_id, code) UNIQUE, one is_default per tenant

Transaction snapshots (JSONB, immutable after issue)
├── sourcing_events.payment_terms_snapshot / delivery_terms_snapshot
├── sourcing_event_lines.delivery_terms_snapshot
├── supplier_quotations.payment_terms_response / delivery_terms_response
├── negotiation_term_revisions (supplier_quotation_id FK, negotiation_id FK, term_type, field_key,
│                                initial/supplier/buyer/agreed values, status)
└── purchase_orders.payment_terms_snapshot / delivery_terms_snapshot (+ payment_terms summary text)
```

Migration: `1731999500000-CreateProcurementTermsTables.ts` (+100000 convention) — additive only,
Vietnamese column comments, FKs to `tenants` / `payment_methods` / `shipping_methods` /
`supplier_quotations` / `supplier_quotation_negotiations`.

## Business rules enforced in backend

- Schedule percentages use decimal-string money arithmetic (no floats), each `0 < pct ≤ 100`,
  **total exactly 100%**; `single` ⇒ exactly 1 schedule, `installment` ⇒ ≥ 2; `dueDays ≥ 0`;
  `custom` trigger requires a description; early-payment discount `0–100%` and days `> 0` when used.
- Code unique per tenant per kind; at most one default per kind; a default must be `active`;
  only `active` records are selectable for new transactions; inactive historical snapshots stay readable.
- Delivery: `leadTimeDays ≥ 0` (empty = by agreement). Shipping method / freight / cost-type
  fields were **removed from delivery terms** (2026-12-14): shipping fees are declared by the
  supplier per quotation line, so no master-data shipping configuration is kept.
- Used terms cannot be hard-deleted (delete deactivates instead); duplicate creates an inactive copy.
- Tenant isolation on every endpoint; supplier resolution of proposed terms is scoped to the
  **buyer** tenant of the RFQ, never to a client-supplied tenant id.
- No automatic payment creation, budget, or ledger effects (§9 scope).

## API (base `/api/v1/procurement-terms`)

Methods: `GET|POST /payment-methods`, `PATCH /payment-methods/:id`; same for `shipping-methods`.
Terms: `GET /payment-terms` (paginated, `search/status/paymentType`), `GET /payment-terms/active`,
`GET|POST|PATCH|DELETE /payment-terms[/:id]`, `POST /payment-terms/:id/duplicate`;
same set for `delivery-terms`. Transaction fields ride existing endpoints:
RFQ create (`paymentTermId`, `deliveryTermId`, flags, per-line `deliveryTermId`),
quotation create/update (`paymentTermsResponse`, `deliveryTermsResponse`),
negotiate (`terms[]`), negotiation-response (`termDecisions[]`).

## Screens delivered

- Master Data → **Payment Terms** (list + drawer form with Payment Schedule Builder:
  add/remove/reorder milestones, trigger select, live total/remaining %, save locked ≠ 100%).
- Master Data → **Delivery Terms** (list + form: general information + lead-time configuration).
- RFQ Create: Payment & Delivery Terms section (selects + required/negotiable/deviation switches,
  per-line delivery override) and RFQ Detail overview shows the snapshotted terms.
- Supplier Quotation Editor: terms section (buyer requirement, response radio, proposed term/
  lead time/partial, remark) + pending term revisions in the negotiation panel.
- Buyer negotiation modal: propose payment term / lead time per round; negotiation drawer shows
  requested vs supplier terms and revision history with agreed values.
- PO Detail: agreed payment terms summary + delivery terms snapshot.

## Seed instructions

No manual step needed for methods/example terms: they are seeded idempotently per tenant on first
list call (`ensureExampleTerms`). To re-seed another tenant, simply open Master Data → Payment Terms
as a buyer of that tenant once (or call `GET /api/v1/procurement-terms/payment-terms`).

## Known limitations / remaining tasks

- Terms comparison is presented per quotation (RFQ overview + negotiation drawer) rather than as
  extra columns in the commercial comparison matrix; highlighting of deviations is per-quotation.
- Buyer negotiation UI sends `paymentTerm` and `leadTimeDays` proposals; other fields
  (schedule, shipping cost type, partial delivery…) are supported by the API/DTOs and supplier
  counter-proposals, with UI follow-up possible.
- Negotiation rounds still require at least one priced line from the buyer side (existing DTO);
  term-only rounds are accepted from the supplier side (`lines: []` + `termDecisions`).
- Delivery-terms records created before 2026-12-14 keep their historical snapshots on
  RFQ/PO JSON; the dropped master-data columns are not recoverable from the form anymore.
- No due-date computation from trigger events: schedules store trigger + due days; actual due-date
  calculation belongs to the payment/AP module when it consumes PO snapshots.
- No automated test suite was added (per task §16 precedent); verified by HTTP E2E on the FMCG demo
  tenant (2026-12-14): master-data seeding + 100%-total validation, RFQ snapshot, submit gating
  (`PAYMENT_TERMS_RESPONSE_REQUIRED`, deviation blocked), negotiation revision accept, award, and PO
  inheriting the negotiated 30/70 schedule.
