# PMS-70 — Procurement dashboard (spec snapshot)

**Issue:** PMS-70 — https://huyngovn.atlassian.net/browse/PMS-70  
**Frozen at:** 2026-11-20 (branch `feature/PMS-70-procurement-dashboard`)

## Scope

Read-only buyer dashboard aggregates: PR/PO/sourcing counts by status, issued PO spend by supplier, approved PR spend by org unit, delivery/Sourcing SLA signals.

**Out:** PDF export, FE widgets (PMS-87+).

## API

`GET /procurement-dashboard?orgUnitId=&from=&to=&lateShipmentDays=`

## Verification

| AC | Check |
|----|-------|
| Tenant scoped | e2e 403 supplier |
| Totals match documents | e2e counts ≥ smoke-created docs |