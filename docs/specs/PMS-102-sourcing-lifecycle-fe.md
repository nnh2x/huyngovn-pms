# PMS-102 — Sourcing lifecycle FE (invite → open → PO)

**Branch:** `feature/PMS-102-sourcing-lifecycle-fe`

## Scope

| API | UI |
|-----|-----|
| `POST/GET …/sourcing-events/:id/supplier-invitations` | Tab Suppliers: invite active links + list |
| `POST …/sourcing-events/:id/open-quotations` | Overview: Open quotations |
| `POST …/sourcing-events/:id/purchase-orders` | Award tab: Create POs (approved award) |

## AC

1. Buyer invites ≥1 active supplier link after RFQ exists.
2. Buyer opens quotations when ready; comparison/award tabs unlock.
3. After approved award, buyer creates POs and can open PO list links.