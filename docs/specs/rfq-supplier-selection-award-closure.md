# RFQ Supplier Selection, Award & Closure (spec snapshot)

**Source:** `backend/tasks/rfq_supplier.md` · **Status:** Phase 1 implemented (this change)
**Related:** `docs/specs/PMS-53-evaluation-scoring.md` (weighted scoring rules reused as-is)

## As-Is gaps found (verified in code)

| Area | Gap |
|---|---|
| Evaluation tab | Read-only table; no criteria/scores API client in frontend → always "No scored quotations yet" |
| Recommendation | No deterministic per-item / single-supplier recommendation; award choice was an unlabelled dropdown |
| Award UI | Only "award all lines to one quote"; backend already supported per-line multi-supplier allocations |
| Validation | Approve re-checked terms only; no structured blocking/warning result, no coverage/override/stale checks |
| Snapshot | PO prices read live from quotation lines after approval |
| Closure | Event lifecycle had no `closed`; no close endpoint or conditions |
| PO retry | New idempotency key after a successful generation would duplicate POs |

## To-Be (Phase 1 delivered)

- **Recommendation engine** (`award-recommendation.ts`, pure + unit-tested):
  per-item lowest evaluated cost (line total + delivery shipping — fees
  live outside `lineTotal`), tie-broken by lead time →
  validity → weighted score; still tied → reported tied, never picked by
  order. Single-supplier ranks full-coverage quotes only (weighted score
  when evaluation is complete, else evaluated cost; `price_fallback` for
  legacy RFQs without criteria). Mixed currencies never compared.
  Expired quotations are ineligible but listed with reasons.
- **Evaluation UI**: criteria editor (editable until scoring starts or
  the award is approved — backend guards both, weights sum 100,
  preset RFQ price=100 / RFP mix), scoring matrix per quotation with
  compliant switches (non-compliant → 0 at backend), automatic price-score
  suggestion prefill (editable), weighted ranking with breakdown.
  Legacy sent RFQ without criteria → PRICE_FALLBACK warning, no fake scores.
- **Award workspace**: strategy single-supplier vs per-item, working
  selection (apply best-per-item / reset / clear / undo), recommendation
  column with reasons, scenario totals (best single / best per item /
  current), summary cards (estimated vs award vs variance; estimated is
  `event.totalAmount`, **not** claimed as approved budget), override
  requires a reason code (+ text for "other"), saved-allocation table with
  zone highlighting kept.
- **Validation** `POST /:id/award/validate` → structured
  `{isValid, blockingIssues[], warnings[]}` (coverage, duplicates, caps,
  expired/stale quotation, override-without-reason, terms, RFP evaluation
  gate). Approve runs the same validation; snapshot fields are frozen at
  save and filled at approve; PO generation reads the snapshot.
- **PO generation**: retry-safe per award (existing generation returned),
  multi-supplier grouping by supplier (existing), snapshot prices.
- **Closure** `POST /:id/close`: requires approved award + every item
  allocated exactly once + PO line for every allocation; sets
  `status='closed'` with closedAt/closedBy/closedAwardId, idempotent,
  audit `sourcing_event.closed`. Closed RFQs reject mutations via
  `assertRfqMutable` and cannot be cancelled.
- **Progress stepper + next-best-action** on the RFQ detail page derived
  from business state; header actions hidden once closed.

## Migration

`1732005000000-AddAwardClosureFields.ts` — all new columns nullable
(backward compatible with existing awards/events).

## AC → verification

| AC | Verification |
|---|---|
| Per-item cheapest + split suppliers recommended; ties surfaced | `award-recommendation.spec.ts` (7 cases) |
| Weighted single-supplier ranking when evaluation complete | unit spec |
| Expired quote ineligible but visible; mixed currencies never compared | unit spec |
| Scoring UI persists via PMS-53 endpoints; weights must sum 100 | backend guard + FE validation; e2e smoke scores 68.00 flow unchanged |
| Validate endpoint: NO_AWARD_DRAFT before draft, valid totals after | e2e smoke additions |
| Approve blocked by validation; snapshot frozen; PO uses snapshot | approve refactor + e2e smoke (approve/PO flow unchanged) |
| PO retry with new key does not duplicate | `createFromAward` generation lookup; smoke same-key idempotency kept |
| Close requires approved award + full allocation + full PO coverage; idempotent | `closeEvent` + e2e smoke closure assertions |
| Frontend builds (strict TS) and backend builds | `npm run build` both packages |

## Award Decision Workspace refactor (follow-up)

- Dashboard: responsive icon grid (estimated / awarded goods / shipping /
  total award / savings goods-basis + % / items / suppliers / expected POs)
  with a state tag distinguishing current selection vs saved draft vs
  approved snapshot; over-estimate awards raise a warning (FE + backend
  `ESTIMATE_EXCEEDED` validation warning, same goods basis both sides).
- Scenario cards for Single / Best-per-item / Manual with goods, shipping,
  total, suppliers, expected POs, evaluation score, goods-basis savings
  and eligibility status; Apply/Reset/Clear/Undo retained.
- Allocation table on EnterpriseTable: grouped headers (Item / Supplier
  evaluation / Goods / Shipping / Award result), fixed item+action columns,
  column visibility/resizing via saved table prefs, expandable rows with
  delivery points and terms, rich supplier select (score/rank/prices/
  eligibility, search, sort by total/score/lead time, eligible-only filter).
- Supplier allocation summary grouped by supplier (qty, goods, shipping,
  total, share %, expected POs per current PO grouping rule), expandable
  to lines/delivery points.
- Validation panel gains a Passed/Failed checklist (completeness,
  eligibility, terms, evaluation, override reasons, quotation freshness
  incl. revision changes) above the detailed issue lists.
- Sticky action footer (total, allocated count, save state; Validate /
  Save Draft / Approve / Create PO / Close) with dirty tracking and a
  `beforeunload` guard for unsaved changes. Stepper compacted; sticky
  header/tabs were already provided by the detail page CSS.
- Audit metadata on award draft save/approve now includes the allocation
  list (line, supplier quotation, amount, selection reason).

## Deferred (Phase 2/3 per task §21)

Quantity-split award UI (model already allows multiple rows per item),
item-level technical evaluation, supplier notifications for
unsuccessful bidders, approval-workflow integration for awards,
historical-performance/AI recommendations.
