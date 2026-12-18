# PMS portfolio demo trial — spec snapshot

**Issue:** portfolio / ops (no Jira key assigned at implementation time)  
**Frozen at:** 2026-03-18 (branch `feature/pms-portfolio-demo-trial`)  
**Author:** agent

> Spec snapshot for this branch. Source: portfolio form requirements + backend prompt.

## Traceability

| Artifact | Link / ID | Read? |
|----------|-----------|-------|
| Portfolio form | `#pms-trial-form` on ngo-nhat-huy-portfolio | ☑ |
| Turnstile widget | `portfolio-pms-demo` sitekey public | ☑ |
| Backend prompt | User task “PMS Demo Account API” | ☑ |

## Scope (in / out)

**In scope (this PR):**

- `POST /api/pms/trial` (public, Turnstile, rate limit)
- Provision Admin (buyer) + NCC (supplier) demo users
- EN/VI email with login URLs + credentials (no password in JSON)
- `demo_trial_requests` table + migration
- Console / SMTP / Resend mail providers
- Unit tests + module README

**Out of scope:**

- Frontend portfolio HTML changes (caller sets `PMS_TRIAL_API.url`)
- Full FMCG seed attached to every trial tenant
- Jira workflow / status automation

## Business rules

1. Valid email + Turnstile OK → provision or resend.
2. Admin = `role=buyer`; NCC = `role=supplier` + supplier portal admin.
3. Login username = synthetic `*@pms.demo` email (PMS auth is email-based).
4. Active trial within TTL → reset passwords + resend (Option A).
5. Expired trial → deactivate old users, create a new pair.
6. Rate limit: cooldown per email (default 120s), max N/day per email (+ IP budget).
7. Disposable domains blocked when `PMS_DEMO_BLOCK_DISPOSABLE=true`.
8. Never return passwords in HTTP response; audit logs store email hash only.

## API & data

| Method | Path | Notes |
|--------|------|-------|
| POST | `/api/pms/trial` | VERSION_NEUTRAL; `@Public()` |

**Entities / migration:** `1732105400000-CreateDemoTrialRequests` → `demo_trial_requests`

**Enums / statuses:** `active` \| `expired` \| `revoked`

## Acceptance criteria → verification

| # | Criterion | Verification |
|---|-----------|--------------|
| 1 | Valid email + Turnstile OK → 200 + mail with Admin + NCC + URLs | unit `pms-trial.service.spec.ts`; manual curl + `MAIL_PROVIDER=console` |
| 2 | Missing/fake token → 403, no user create | TurnstileService + service flow |
| 3 | Rapid submit → 429 | unit rate-limit case |
| 4 | Disposable mail → 400 | unit + `disposable-emails.spec.ts` |
| 5 | Password not in JSON | unit asserts response body |
| 6 | Secrets only in env | `.env.example` docs; no hard-coded secret |

## Open questions

- Assign Jira key when product wants RTM linkage.
- Whether portfolio trials should attach to pre-seeded FMCG tenant IDs via `PMS_DEMO_*_TENANT_ID`.
