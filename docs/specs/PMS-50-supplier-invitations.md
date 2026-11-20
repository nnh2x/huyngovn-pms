# PMS-50 — Supplier invitations to sourcing event (spec snapshot)

**Frozen at:** 2026-11-20 · branch `feature/PMS-50-sourcing-invitations`

## Scope

- Buyer invites **multiple** active buyer–supplier links to a **draft** sourcing event.
- Unique invitation per `(sourcing_event_id, buyer_supplier_relationship_id)`.
- Supplier **inbox** (tenant-scoped); accept / decline with timestamps.
- Outbox `sourcing_event.supplier_invited` per new invitation (idempotent).

## Out of scope

- Quotation submission (PMS-51), email delivery worker.

## AC → verification

| AC | Verification |
|----|----------------|
| Supplier sees only own invitation | inbox filter + e2e |
| Duplicate prevention | DB unique + e2e repeat invite |