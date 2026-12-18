# Product

<!-- impeccable:product-schema 1 -->

## Platform

web 1add
 
## Users

**Primary — buyer-side procurement staff and approvers.** They work in an
enterprise procurement department, handling purchase requisitions, approval
inboxes, sourcing events (RFQ/RFP), purchase orders, goods receipts, invoice
matching, budget control and reports from a desktop-oriented back-office web
app. Their job is to move a purchase from initial request to a paid,
reconciled document without losing traceability.

**Secondary — suppliers.** Suppliers use the supplier portal to accept
sourcing invitations, submit quotations, and confirm/fulfil issued purchase
orders. Supplier flows must never complicate the buyer core flow.

## Product Purpose

PMS (presented in the UI as **procura**) runs one continuous procurement
document flow: purchase requisition → approval → sourcing (RFQ/RFP and
quotation comparison) → purchase order → goods receipt → supplier invoice
three-way matching → payment tracking, with budget-backed lines and an audit
trail. It exists so buyers and approvers can create, track, amend and decide
on procurement documents with clear authority, contextual history and
transparent status at every step. Success looks like shorter, less error-prone
approval and sourcing cycles, fewer matching exceptions, and documents whose
budget, approval and fulfilment history can always be explained.

## Positioning

The differentiating mechanism is the single, connected document lifecycle:
one workspace where the requisition, its approval workflow, the sourcing
event and resulting quotations, the issued PO, the goods receipt and the
three-way invoice match are the same connected record — budget-checked at
the line level and auditable end to end — rather than separate tools joined
by hand-offs.

## Operating Context

Enterprise back-office use, primarily desktop browsers in an office setting,
with long data tables, dense filters and frequent approve/reject decisions
under time pressure. Work is organised as two portals behind one login:
the buyer portal (including approvals, budget and master data) and the
supplier portal. The product is multi-tenant with role-based access.
The product ships bilingually in Vietnamese and English.

## Capabilities and Constraints

- Buyer portal: executive dashboard, purchase requisitions (list/create/detail
  with budget-backed lines), approval inbox with delegated/history queues,
  RFQ/RFP sourcing, quotation comparison and evaluation/award, purchase
  orders, goods receipts, invoice matching, budget reports, reports/audit,
  and master data (items, UOMs, locations, cost centers, organization,
  fiscal/budget, company, procurement config, employees, approval workflows,
  suppliers).
- Supplier portal: dashboard, sourcing invitations, quotation editor, and
  issued purchase orders with confirmation.
- Durable constraint — **keep the incumbent stack**: React + Vite +
  Ant Design 5 + Redux Toolkit. Extend existing patterns; do not migrate
  UI/state frameworks as a side effect of design work.
- Durable constraint — **bilingual parity**: every user-visible string must
  exist in Vietnamese and English; no mixed-language screens.
- Preserve existing business logic, API contracts, authentication,
  authorization and tenant isolation during UI work.
- Core terminology follows the document model: PR (purchase requisition),
  RFQ/RFP (sourcing events), PO (purchase order), GRN (goods receipt),
  three-way match (PO ↔ GRN ↔ supplier invoice).
- Undecided: target industry vertical (an FMCG demo seed exists, see
  Evidence on Hand, but no industry focus has been confirmed as the
  go-to-market position).

## Brand Commitments

- Product name in the UI: **procura** (workspace taglines distinguish the
  buyer and supplier portals).
- Brand palette: the procura teal primary (`#176B5B` light / `#69B99A` dark)
  on deep green-navy neutrals — a binding identity constraint, not a
  suggestion to swap for a generic admin blue.
- Typography: IBM Plex Sans with Inter fallback, loaded for both locales.
- Voice: precise, enterprise, document-oriented; labels name the document
  and the action plainly in both languages.

## Evidence on Hand

- Source code and routes in `src/` are the current evidence for implemented
  capabilities.
- Runnable demo seed: FMCG scenario with ready-made buyer/supplier accounts
  and data (`backend/scripts/seed-fmcg-ai.ts`, operator guide in
  `docs/seed/PMS-FMCG-AI-README.md`).
- Design source material: Figma enterprise procurement frames referenced in
  `docs/design/FIGMA.md` and the PMS-75 spec snapshot under `docs/specs/`.
- Product/engineering record: Jira project PMS (`huyngovn.atlassian.net`),
  spec snapshots in `docs/specs/`, redesign program PMS-102.
- No approved brand guide, customer testimonials, case studies, real-customer
  logos, pricing, or benchmark results exist yet — future work must not
  fabricate them.

## Product Principles

1. **Buyer and approver tasks first.** Prioritise scanability and speed of
   the daily queues (requisitions, approvals, purchase orders); supplier
   simplicity follows. Preserve procurement data and tenant boundaries.
2. **One document, one truth.** Every screen should reinforce that a
   purchase is a single traceable record across approval, sourcing,
   fulfilment and matching.
3. **Bilingual parity.** Vietnamese and English are equally first-class;
   a screen is not done until both locales read naturally.
4. **Accessible by default.** WCAG 2.2 AA for text and primary components
   is the floor, including in the dark theme. Help users complete
   procurement work with fewer unnecessary interactions; make dense
   operational information easy to scan.
5. **Evolve the incumbent system.** Reuse the Antd 5 / Redux patterns and
   tokens already in the codebase; change frameworks only by explicit
   product decision. Keep buyer and supplier responsibilities clear while
   retaining shared shell patterns.

## Accessibility & Inclusion

WCAG 2.2 AA is the confirmed target for contrast and primary-component
accessibility in both light and dark themes. Both shipped locales
(Vietnamese and English) must meet it.
