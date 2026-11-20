# PMS-97…101 — Advanced FE workflows (master spec)

Frozen branch: `feature/PMS-97-fe-advanced-workflows`  
Jira: PMS-97 (RFQ) · PMS-98 (Award) · PMS-99 (Quotation editor) · PMS-100 (Payments) · PMS-101 (Audit)

**Branch status:** UI + `GET .../quote-form` implemented on `feature/PMS-97-fe-advanced-workflows`.

## PMS-97 — Create RFQ from approved PR lines

| API | Role | UI |
|-----|------|-----|
| `GET /sourcing-events/eligible-lines?purchaseRequisitionId=` | buyer | Load lines after PR id |
| `POST /sourcing-events` | buyer | Form submit → redirect event detail |

**AC:** User enters PR UUID → eligible lines → amounts → create RFQ (idempotency).

## PMS-98 — Award edit & approve

| API | Role | UI |
|-----|------|-----|
| `GET .../quotation-comparison` | buyer | Pick winning quote |
| `GET /supplier-quotations/:id` | buyer | Map quote line ids |
| `PUT .../award` | buyer | Save allocations |
| `POST .../award/approve` | buyer | Approve with idempotency key |

**AC:** Award-all-from-quote + approve when comparables open.

## PMS-99 — Supplier quotation editor

| API | Role | UI |
|-----|------|-----|
| `POST /supplier-quotations` | supplier | Create from accepted invitation |
| `GET/PATCH /supplier-quotations/:id` | supplier | Edit draft lines |
| `POST .../submit` | supplier | Submit revision |

**AC:** New quote wizard + edit route; list links to editor.

## PMS-100 — Payment requests

| API | Role | UI |
|-----|------|-----|
| `GET/POST .../supplier-invoices/:id/payment-requests` | buyer | Invoice detail |
| `POST /payment-requests/:id/post` | buyer | Post payment |

**AC:** Create draft payment + post from invoice detail.

## PMS-101 — Audit log export

| API | Role | UI |
|-----|------|-----|
| `GET /common/audit-events?page&limit` | buyer | Reports tab + CSV download |

**AC:** Paginated table + export current page to CSV.