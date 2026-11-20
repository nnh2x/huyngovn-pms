# PMS-42 — Approval Instances & Tasks (spec snapshot)

**Frozen at:** 2026-11-20 · branch `feature/PMS-42-approval-instances`

## Scope

- Create **approval instance** from matched active workflow (PMS-41): snapshot definition id + version + steps.
- **Tasks** per step (`waiting` / `pending`); first tier `pending`, later tiers `waiting`.
- Idempotent `idempotencyKey`; one `in_progress` instance per document.
- Read APIs: get, by document, inbox by user `role`.
- **Out of scope:** approve/reject (PMS-43), UI (PMS-44).

## AC → verification

| AC | Verification |
|----|----------------|
| Rule snapshot retained | instance stores workflow version + task roles |
| Idempotent retry | unique idempotency + e2e |
| History consistent | GET instance + tasks ordering |