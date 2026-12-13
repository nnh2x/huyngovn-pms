# PMS — Information & Survey Management (spec snapshot)

**Source:** `backend/tasks/d.md` — “Implement Enterprise Dynamic Information Request & Survey Management”
(no Jira key was provided with the task; create/link the PMS issue when filing the PR)
**Frozen at:** 2026-12-13 (branch `feature/information-survey-management`)
**Author:** agent implementation from task-file spec

> Snapshot for this branch. Canonical task definition stays in `backend/tasks/d.md`.
> Do not edit after merge except to fix typos; new work = new ticket.

## Traceability

| Artifact | Link / ID | Read? |
|----------|-----------|-------|
| Task spec | `backend/tasks/d.md` (§1–§18) | ☑ |
| BRD / FRD / SRS (Confluence) | not provided with task | ☐ |
| Jira issue | not provided with task | ☐ |

## Scope (in / out)

**In scope (this PR):**

- Dynamic Form Engine (25 field types, conditional logic, validation, scoring) shared by Template Builder preview and Response forms.
- Template management with immutable published versions, clone/new-version/archive, version history.
- Information Requests + 4 survey types (demand, market, supplier assessment, general) from published templates.
- Snapshot assignments at publish (users, suppliers, departments/teams/org units; designated respondent or membership expansion), response scopes with duplicate prevention.
- My Assignments + dynamic response form (draft/autosave with optimistic concurrency, submit with immutable versions, attachments, history, revision loop).
- Review workflow (accept/reject/request-revision, field + overall comments with internal/respondent visibility, manual + automatic scoring).
- Overview dashboard, supplier comparison matrix, demand consolidation via semantic mapping, Excel/ZIP exports (sync + background jobs).
- Buyer + Supplier portal navigation with pending-assignment badge; business-level data access (no new RBAC).
- Seed script with 4 demo templates + demo requests/responses.

**Out of scope / deferred:**

- New RBAC / Role / Permission management (explicitly excluded by task §1, §14).
- Automated test suite creation (explicitly excluded by task §1, §16).
- External AI provider integration (local adapter only, §15).
- Automatic PR/RFQ/PO creation from surveys (finance constraints §10.3 — conversion records a source link only).

## Business rules (from task §4–§14, summarized)

1. Only Draft template versions are editable; Published versions are immutable. Editing a published template = create new version.
2. Requests pin an exact template version; archived templates cannot start new requests.
3. Conditional logic: fixed operators (equals…in/not_in), AND/OR, circular dependencies rejected at schema validation. Hidden fields are dropped from answers, never required, excluded from progress/scoring.
4. Publish snapshots assignments; response scope prevents duplicate assignments (unique `request_id + scope_key`).
5. Submitted responses are immutable; changes happen via reviewer-requested revision → resubmit creates a new version.
6. Backend is authoritative for status transitions and validation; frontend never decides lifecycle status.
7. Surveys never reserve/commit/consume budget and never auto-create PR/RFQ/PO.
8. Tenant isolation from JWT context only; supplier party access is assignment-based (supplier may belong to a different tenant than the buyer request — same pattern as SupplierQuotations `supplierTenantId`/`buyerTenantId`).

## API & data

**Entities / migration:** `1731998600000-CreateInformationSurveyTables.ts` (16 tables) + `1731998700000-AddInformationSurveyColumnComments.ts` (Vietnamese comment on all 216 columns; entities carry matching `comment:` metadata) — see `docs/information-survey.md` ERD

**Base path:** `/api/v1/information-survey/...` (full table in `docs/information-survey.md`)

## Acceptance criteria → verification

| # | Criterion | Verification |
|---|-----------|--------------|
| 1 | Template lifecycle + published immutability | HTTP: PATCH published version → 409; builder UI |
| 2 | Request publish creates snapshot assignments, deduped by scope | Seed + HTTP counts; DB `information_request_targets` |
| 3 | Supplier (cross-tenant) sees only own assignments, submits, cannot open buyer-only data | HTTP: supplier counts/assignments OK, buyer request/response → 403 |
| 4 | Revision loop preserves history (v1 → revision → v2 → accept + manual score) | HTTP lifecycle script (all checks passed 2026-12-13) |
| 5 | Demand consolidation uses semantic mapping, segregates currency/UOM | HTTP demand-consolidation on seeded demand survey (1 line, no warnings) |
| 6 | Background export job completes and downloads a valid .xlsx | HTTP job lifecycle poll → completed, download starts with `PK` |
| 7 | Build/lint clean | `npm run build` (backend + frontend), backend eslint on new files, `npm test` (6/6) |
| 8 | Every table column has a Vietnamese DB comment; module UI available in EN + VI | `col_description` count 216/216 after `1731998700000`; `infoSurvey.*` keys in both locales |

## Open questions (resolve before merge)

- Jira key/linkage for PR traceability (AGENTS.md doc-first flow) — none was provided with the task.
- Whether the PMS worker process (`PMS_ROLE=worker`) is deployed everywhere the API runs; export jobs fall back to inline processing after 8s when no worker claims them.
