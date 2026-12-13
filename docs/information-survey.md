# Information & Survey Management — Architecture & Delivery Notes

Dynamic Information Request & Survey Management on top of the existing PMS stack
(NestJS + TypeORM/Postgres, React + Vite + Ant Design + RTK Query). Spec source:
`backend/tasks/d.md`; snapshot: `docs/specs/PMS-information-survey-management.md`.

## 1. Architecture overview

```
Buyer/Supplier Portal (React, lazy routes)
  └─ DynamicFormRenderer (single renderer: Builder preview + Response + Review readonly)
       │  RTK Query (api/information-survey.ts)
Backend (NestJS module: modules/information-survey)
  ├─ dynamic-form.engine.ts      pure schema/conditional/validation/progress/scoring logic
  ├─ TemplatesService            templates + immutable versions (+ sections/fields rows)
  ├─ RequestsService             requests, snapshot assignments at publish, lifecycle actions
  ├─ ResponsesService            my assignments, draft (optimistic rowVersion), submit → version+answer rows
  ├─ AttachmentsService          S3 object storage (local-disk fallback for legacy files), field-config validation
  ├─ ReviewsService              accept/reject/request-revision, comments, manual scores
  ├─ AnalyticsService            overview, comparison matrix, demand consolidation (semantic mapping)
  ├─ ExportsService              Excel (ExcelJS) + ZIP bulk attachments, BullMQ queue + inline fallback claim
  ├─ DirectoryService            tenant-scoped selector lookups (search + paging)
  ├─ IntegrationService          conversion source-link contract (no budget impact)
  ├─ AiService (local adapter)   deterministic draft template suggestion, no external calls
  └─ AccessService               business-level access (owner/reviewer/respondent/supplier-party), audit + notifications
Postgres: relational core + JSONB schema/answers snapshots · S3 (`S3ObjectStorage`, bucket from `S3_BUCKET`) for uploaded attachments/supporting files with local-disk read fallback for pre-S3 files · Redis/BullMQ queue `information-exports` (worker processor; generated export files remain on local disk)
```

Key design decisions:

- **Schema stored twice, deliberately:** `information_template_versions.schema` (JSONB) is the canonical immutable snapshot used for rendering/validation; `information_template_sections/_fields` rows are derived projections for querying/inspection. Same for responses: immutable version JSON + flattened `information_response_answers` rows.
- **No EAV, no per-question columns, no single-JSONB system:** requests/targets/responses/reviews/comments/attachments/activity/exports are relational tables with FKs, unique constraints and indexes (migration `1731998600000`).
- **Frontend/backend engine parity:** `frontend/src/utils/dynamic-form.ts` mirrors the backend engine for UX only; the backend re-validates everything and owns all status transitions.
- **Hidden-field semantics:** values of conditionally hidden fields are dropped at clean time (draft + submit), excluded from required checks, progress and scoring denominators.
- **Scoring:** automatic (correct values / option scores / rating-normalized) at submit; manual scores recorded by reviewers; hidden fields excluded, visible-unanswered scored fields stay in the denominator.

## 2. Business workflow

```mermaid
flowchart TD
    A["Template Builder<br/>Thiết kế mục + câu hỏi<br/>mỗi câu: nhãn, kiểu, bắt buộc,<br/>hướng dẫn text + file đính kèm"] --> B["Lưu nháp<br/>schema JSON + đồng bộ<br/>bảng fields & file hướng dẫn"]
    B --> C["Xem trước<br/>cùng DynamicFormRenderer<br/>cột: STT · Câu hỏi · Câu trả lời · Hướng dẫn"]
    C --> D{"Phát hành?"}
    D -->|Rồi| E["Phiên bản Published<br/>bất biến, chốt schema"]
    D -->|Sửa tiếp| A
    E --> F["Tạo Yêu cầu / Khảo sát<br/>chọn phiên bản đã phát hành<br/>đối tượng nhận + file hướng dẫn yêu cầu (S3)"]
    F --> G["Phát hành yêu cầu<br/>chụp snapshot assignment<br/>+ thông báo người nhận"]
    G --> H["Người trả lời: Việc được giao"]
    H --> I["Biểu mẫu phản hồi<br/>cột Hướng dẫn: đọc text / tải file<br/>trả lời + đính kèm chứng từ (S3)"]
    I --> J["Lưu nháp / tự lưu<br/>optimistic concurrency"]
    J --> K["Nộp phản hồi<br/>tạo phiên bản bất biến v(n)"]
    K --> L["Reviewer đánh giá<br/>nhận xét theo trường, điểm thủ công"]
    L -->|Chấp nhận| M["Accepted — kết thúc"]
    L -->|Từ chối| N["Rejected — kết thúc"]
    L -->|Yêu cầu bổ sung| O["Revision Required<br/>sao chép bản nháp làm việc<br/>gồm câu trả lời + chứng từ"]
    O --> I
    M --> P["Tổng hợp & Phân tích<br/>so sánh nhà cung cấp / tổng hợp nhu cầu"]
    N --> P
    P --> Q["Xuất Excel / ZIP<br/>đồng bộ hoặc job nền"]
    P --> R["Chuyển đổi kết quả<br/>chỉ ghi liên kết nguồn<br/>không phát sinh ngân sách"]
```

Lifecycle (`Overdue` là trạng thái tính toán theo hạn, không thay thế trạng thái vòng đời):

```text
Template:  Draft ──publish──▶ Published (immutable) ──new version──▶ Draft v(n+1)
           any ──archive──▶ Archived (no new requests; existing requests keep pinned version)
Request:   Draft ──publish──▶ Open ─▶ In Progress ─▶ Under Review ─▶ Completed ─▶ Closed
                                                     └──────────────▶ Cancelled (from non-terminal)
Assignment/Response:
           Pending ─▶ Draft ─▶ Submitted ─▶ Accepted / Rejected
                            ▲         │
                            └─ Revision Required (reviewer implies reason; working copy cloned
                               from last submitted version incl. attachments) ─▶ Draft ─▶ Submitted (v2…)
```

Request status is recomputed server-side from assignment states after submit/review/publish/add-recipients
(`RequestsService.recomputeStatus`): all accepted/rejected ⇒ Completed; all submitted-or-terminal ⇒ Under Review;
any activity ⇒ In Progress; else Open.

## 3. ERD (logical)

```mermaid
erDiagram
    information_templates ||--o{ information_template_versions : has
    information_template_versions ||--o{ information_template_sections : contains
    information_template_versions ||--o{ information_template_fields : defines
    information_templates ||--o{ information_requests : used_by
    information_template_versions ||--o{ information_requests : pinned_by
    information_requests ||--o{ information_request_targets : assigns
    information_requests ||--o{ information_request_items : relates
    information_requests ||--o{ information_request_links : converts_to
    information_requests ||--o{ information_export_jobs : exports
    information_request_targets ||--o| information_responses : answered_by
    information_responses ||--o{ information_response_versions : versions
    information_response_versions ||--o{ information_response_answers : flattens
    information_responses ||--o{ information_response_attachments : evidence
    information_responses ||--o{ information_response_reviews : reviewed
    information_responses ||--o{ information_response_comments : discussed
    information_requests ||--o{ information_activity_logs : traced
```

Tables (16): `information_templates`, `information_template_versions`, `information_template_sections`,
`information_template_fields`, `information_requests`, `information_request_targets` (assignments),
`information_request_items`, `information_responses`, `information_response_versions`,
`information_response_answers`, `information_response_attachments`, `information_response_reviews`,
`information_response_comments`, `information_request_links`, `information_activity_logs`,
`information_export_jobs`. All tenant-scoped (`tenant_id` FK), soft-archival via status (no hard delete of used templates).

## 4. Database migration summary

`backend/src/database/migrations/1731998600000-CreateInformationSurveyTables.ts` (newest +100000 per repo convention):

- Additive only: `CREATE TABLE IF NOT EXISTS` ×16, FKs to `tenants`, `users`, `supplier_profiles`,
  `item_masters`, `org_units`, `stored_documents`; unique constraints on template code per tenant,
  `(template_id, version_number)`, `(version_id, section_key/field_key)`, request code per tenant,
  `(request_id, scope_key)` for assignments, `(response_id, version_number)`, conversion link target.
- 10 indexes for tenant/status/due-date, respondent/supplier assignment lookups, answer analytics, activity, exports.
- Verified: `migration:run` applied cleanly on the dev Postgres (2026-12-13); `migration:show` lists it last.
- `1731998700000-AddInformationSurveyColumnComments.ts`: adds a Vietnamese `COMMENT ON COLUMN` to
  **all 216 columns** of the 16 tables (verified in `information_schema` + `col_description`: 216/216).
  The TypeORM entities carry the same Vietnamese `comment:` metadata, following the existing
  `AddEntityColumnComments` convention.
- `1731998900000-CreateInformationFieldGuideAttachments.ts`: per-question guide files normalized into
  `information_field_guide_attachments` (one row per file, backfilled from schema JSON).
- `1731999000000-AddInformationTemplateFieldAttributeColumns.ts`: per-question attributes
  (`options`, `guide_text`, `semantic_role`, `master_data_ref`) promoted from field config JSON
  into real columns on `information_template_fields`, backfilled from existing configs.

## 5. API endpoints (base `/api/v1/information-survey`)

Templates (`buyer/platform_admin`): `POST/GET /templates`, `GET /templates/:id`,
`GET /templates/:id/version-history`, `POST /templates/:id/clone|archive|new-version`,
`GET|PATCH /templates/:id/versions/:versionId`, `POST .../versions/:versionId/publish`.

Requests: `POST /requests/preview-recipients`, `POST|GET /requests`, `GET|PATCH /requests/:id`,
`POST /requests/:id/publish|duplicate|cancel|close|extend-deadline|remind|recipients|convert`,
`GET /requests/:id/assignments|responses|attachments|activity|links`,
`GET /requests/:id/comparison`, `GET /requests/:id/demand-consolidation?groupBy=`,
`GET /requests/:id/export?kind=`, `POST /requests/:id/exports`.

Responses: `GET /my-assignments`, `GET /my-assignments/counts`, `GET /my-assignments/:id`,
`PUT /my-assignments/:id/draft`, `POST /my-assignments/:id/submit`, `GET /my-assignments/:id/history`,
`POST /my-assignments/:id/attachments` (multipart), `DELETE /attachments/:attachmentId`,
`GET /attachments/:attachmentId/download`, `GET /responses/:responseId`,
`POST /responses/:responseId/review|comments`.

Analytics/exports/directory/AI: `GET /analytics/overview`, `GET|POST /exports` (+`/:id`, `/:id/retry`, `/:id/download`),
`GET /directory/users|suppliers|items|org-units|cost-centers`, `POST /ai/template-suggestion`.

## 6. Screens delivered

Buyer (`/buyer/information-survey/...`): Overview dashboard · Template Management · Template Builder (3-panel,
drag-and-drop, settings panel, undo/redo, preview, AI suggest, version history) · Information Requests ·
Surveys · Create Request/Survey (audience builder + recipient preview + semantic mapping) ·
Request Detail (Overview/Assignments/Responses/Comparison/Demand/Attachments/Activity tabs, review drawer,
publish/extend/remind/add-recipients/convert/export actions) · My Assignments · Response form
(autosave, progress, revision highlight, history) · Response & Analytics (comparison, demand, export jobs).

Supplier (`/supplier/information-survey`): My Assignments + Response form (same components, own-data only).

All module UI strings are internationalized (`infoSurvey.*` + missing `status.*` keys in
`frontend/src/i18n/messages.ts`, English + Vietnamese); switch language in the shell to toggle.
Navigation group “Information & Survey” in `nav-config.ts` with a live pending-assignment badge on My Assignments.

## 7. Business data access rules (no new RBAC)

Roles only reuse the existing `buyer|supplier|platform_admin` guard. Visibility is decided in the backend:

- **Template owner:** manages own templates; any buyer in the tenant may use Published templates and clone them.
- **Request owner:** full lifecycle + export for own requests. **Assigned reviewers:** view/review responses of that request.
- **Respondent:** only own assignments (direct user, supplier profile match, or shared department assignment via
  existing org membership). Supplier users never see other suppliers' responses, internal comments or manual scores.
- **Cross-tenant supplier party:** a supplier user may belong to a different tenant than the buyer request
  (existing PMS pattern, cf. SupplierQuotations). Access is then granted by assignment party
  (`supplierProfileId` match), never by trusting a client-supplied tenant id. Directory tenant override for
  selector fields is accepted only with a matching assignment.
- File download/export all re-check the same rules server-side (knowing a file/job id is not enough).

## 8. Files created / modified

Created: 16 entities + 1 migration (`backend/src/database/...`), backend module
`backend/src/modules/information-survey/**` (engine, 11 services, 4 controllers, DTOs, worker processor/module),
`backend/scripts/seed-information-survey.ts`, frontend types/api/utils, `DynamicFormRenderer`,
comparison/demand panels, 8 buyer pages + supplier wrapper, this doc + spec snapshot.

Modified (intentional only): `backend/package.json` (seed script), `backend/src/app.module.ts` (module + test entities +
worker registration), `backend/src/database/data-source.ts`, `backend/src/infrastructure/queue/queue-names.ts`,
`frontend/src/App.tsx` (lazy routes), `frontend/src/api/baseApi.ts` (tags), `frontend/src/i18n/messages.ts` (nav keys EN/VI),
`frontend/src/layout/AppShell.tsx` (pending badge), `frontend/src/layout/nav-config.ts` (Information & Survey group).

## 9. Seed data

```bash
cd backend
npm run seed:information-survey -- --tenantId=<uuid> [--ownerEmail=<email>] [--allow-production]
```

Creates (idempotent by code): 4 published templates (`INFO-REQ-PROFILE`, `DEMAND-PURCHASE-PLAN`,
`SUPPLIER-ASSESS`, `GENERAL-FEEDBACK`) with sections/fields/conditional logic/scoring/semantic mapping;
demo requests `ISR-DEMO-001` (information request, owner+supplier audience, one demo response + attachment
metadata file), `ISR-DEMO-002` (demand survey with a submitted demand line for consolidation),
`ISR-DEMO-003` (supplier assessment, only if a supplier exists in the tenant). Re-running is a no-op for
existing rows and never overwrites submitted responses. Verified three consecutive runs on the FMCG demo tenant.

## 10. Performance considerations

- Server-side pagination/filtering on all lists; directory selectors search with debounce + `limit=20`.
- Canonical JSON snapshots avoid N+1 rendering; flattened answer rows + indexes support analytics filters.
- Overview/analytics aggregate over the caller's scoped requests in memory after indexed fetches — adequate at
  current scale; move to SQL aggregation if tenant request volume grows (see Limitations).
- Lazy-loaded frontend routes; RTK Query tag invalidation scoped per entity; comparison matrix caps rendered
  columns by user selection with horizontal scroll; exports stream through background jobs with progress polling.

## 11. Known limitations & remaining tasks

- Export jobs: BullMQ queue `information-exports` with worker processor (`PMS_ROLE=worker`); in single-process
  dev runs a job still queued after 8s is claimed inline (race-safe via status claim), so jobs always complete.
- Conversion records a source link only (by finance design): creating the follow-on PR/RFQ still goes through
  its existing workflow; a one-click PR draft generator from mapped demand lines is a sensible next step.
- Reminder *scheduling* is configuration + manual/`remind` trigger (notifications created); wiring the global
  scheduler/cron to `reminderConfig.beforeDays` remains.
- Rich Text fields render as a large text area (no rich-text editor dependency exists in the stack).
- Department/team expansion uses existing `employee_org_memberships`; no Team management was built (per task).
- Overview aggregation is in-memory over scoped rows (see §10).
- Supplier assessment demo assignment depends on a supplier existing in the target tenant at seed time.
- No automated tests were added, per task constraint (§1/§16); verify with the HTTP lifecycle checks summarized
  in the spec snapshot (2026-12-13: template immutability 409, cross-tenant supplier isolation 403s,
  submit → revision → resubmit → accept with manual score, demand consolidation, export job → completed XLSX).

## 12. How to use

1. **Templates:** Information & Survey → Template Management → build with drag-and-drop (left library, center
   canvas, right settings) → Preview → Save Draft → Publish. To change a published template, open it and
   “Create new version”.
2. **Requests/Surveys:** pick a published template → set audience + response scope → Preview recipients →
   Save draft → open detail → Publish (assignments snapshot + notifications).
3. **Respond:** My Assignments → Respond/Resume → auto-save works while typing → Submit. Revision requests
   highlight the fields to fix.
4. **Review:** Request Detail → Responses → View response → Accept / Reject / Request revision / score manually.
5. **Analyze:** Response & Analytics or the request's Comparison/Demand tabs → sync download or queue a
   background export and download when complete.
