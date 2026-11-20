# PMS-48 — PR Amendment, Cancellation & Closure (spec snapshot)

**Frozen at:** 2026-11-20 · branch `feature/PMS-46-48-pr-lifecycle`

## Scope

- `POST :id/revise` from `returned` → `draft`.
- `POST :id/close` from `approved` when no active reservations.
- Line `orderedAmount` / `committedAmount`; PO commit bumps `committedAmount`.

## AC → verification

| AC | Verification |
|----|----------------|
| No close with active reserve | unit + e2e |
| Commit updates ordered/committed | e2e po-budget block |