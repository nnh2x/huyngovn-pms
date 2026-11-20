# PMS-105 — Master data hub (FE closure)

**Covers Jira FE gap vs PMS-84 / EPIC-01–05 master APIs**

| Tab | API |
|-----|-----|
| Items | `/items`, `/item-categories` (PMS-104) |
| UOM | `/units-of-measure` |
| Locations | `/delivery-locations` |
| Cost centers | `/cost-centers` |
| Organization | `/organization/units` |
| Fiscal & budget | `/fiscal/years`, `/budget-accounts` |
| Company | `/company-profile/me` |
| Procurement | `/procurement-config` |
| Suppliers | `/buyer-suppliers/me/buyer` (existing page) |
| Approval workflows | `GET/POST /approval-workflows`, `POST …/activate` |
| Employees | `GET /employees/profiles`, `GET /employees/directory-users`, `POST /employees/profiles` |

Route: `/buyer/master/*` with layout + tab nav; `/buyer/items` redirects to hub.