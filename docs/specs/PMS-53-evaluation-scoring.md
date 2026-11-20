# PMS-53 — Evaluation criteria & scoring (spec snapshot)

**Frozen at:** 2026-11-20 · branch `feature/PMS-53-evaluation-scoring`

## Scope

- Buyer defines **weighted criteria** on a sourcing event (weights sum **100%**).
- Buyer scores **submitted** supplier quotations per criterion (0–100).
- **Technical noncompliance** (`isCompliant: false`) → criterion score treated as 0.
- **Weighted total** = Σ(score × weight/100); reproducible via `weighted-scoring.ts`.
- `GET …/evaluation-results` ranks quotations by total.

## API

| Method | Path |
|--------|------|
| GET/PUT | `/sourcing-events/:id/evaluation-criteria` |
| PUT | `/sourcing-events/:id/quotations/:quotationId/evaluation-scores` |
| GET | `/sourcing-events/:id/evaluation-results` |

**Migration:** `1731993200000-SourcingEvaluationScoring.ts`

## AC → verification

| AC | Verification |
|----|----------------|
| Weights sum per policy | PUT rejects ≠ 100% |
| Noncompliance handling | unit + e2e `isCompliant: false` |
| Scoring reproducible | `weighted-scoring.spec.ts` + e2e |