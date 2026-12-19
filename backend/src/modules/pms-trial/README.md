# PMS portfolio demo trial API

Public endpoint used by the portfolio **Request demo access** form.

## Endpoint

```http
POST /api/pms/trial
Content-Type: application/json
```

Version-neutral under the global `api` prefix (no `/v1`).

### Body

```json
{
  "email": "user@gmail.com",
  "project": "PMS",
  "source": "portfolio",
  "locale": "en",
  "cfTurnstileToken": "<turnstile-token>"
}
```

`cf-turnstile-response` is accepted as an alias for the token.

### Success `200`

```json
{
  "ok": true,
  "message": "Demo accounts will be sent to your email shortly."
}
```

Passwords are **never** returned in the HTTP body — only emailed.

### Errors

| Status | When |
|--------|------|
| 400 | Invalid or disposable email |
| 403 | Turnstile failed / missing token |
| 429 | Rate limited (email cooldown, daily caps) |
| 500 | Provision or mail failure (generic message) |
| 503 | Turnstile secret missing / siteverify down |

## Flow

1. Validate email (+ optional disposable block).
2. Verify Cloudflare Turnstile server-side.
3. Rate-limit by email + IP.
4. If an **active** trial for that email still exists → reset passwords and resend.
5. If a provisioning job is already running for that email → return the same success message.
6. Else create an **isolated** buyer tenant and supplier tenant (suspended) plus inactive Admin/NCC users.
7. Queue industry-based demo generation. The job calls the configured provider (`AI_PROVIDER`, `AI_MODEL`, `AI_BASE_URL`, `AI_API_KEY`) via `AiService`. A seeded catalog is used only when the key is missing. If the key is set and the provider fails, the trial is marked failed instead of shipping placeholder data. Credentials are emailed only after data validation succeeds.
8. Audit `pms.trial.created` / `pms.trial.queued` / `pms.trial.ready` (email **hash** only).

Optional body fields: `companyName`, `industries`, `companySize`, `dataVolume` (`light` default), `historicalYears`, `additionalInstructions`. Unknown industries are rejected; omit `industries` to default to FMCG.

Platform admin: `GET /api/v1/demo-tenants`, `GET /api/v1/demo-tenants/:id/progress`, `POST /api/v1/demo-tenants/:id/retry`.

Login identity in PMS is **email** (shown as “Username” in the mail).

## Env

See `backend/.env.example` section **Portfolio demo trial**.

| Variable | Purpose |
|----------|---------|
| `TURNSTILE_SECRET_KEY` | Cloudflare Turnstile secret |
| `TURNSTILE_SKIP` | Skip verify in non-production only |
| `PMS_DEMO_LOGIN_URL` | Frontend origin base |
| `PMS_DEMO_ADMIN_URL` / `PMS_DEMO_SUPPLIER_URL` | Optional full login URLs |
| `MAIL_PROVIDER` | `console` \| `smtp` \| `resend` |
| `CORS_ORIGINS` | Must include the portfolio origin |

## curl

```bash
# Local with TURNSTILE_SKIP=true and MAIL_PROVIDER=console
curl -sS -X POST http://localhost:3000/api/pms/trial \
  -H 'Content-Type: application/json' \
  -d '{
    "email": "you@gmail.com",
    "project": "PMS",
    "source": "portfolio",
    "locale": "vi",
    "cfTurnstileToken": "dev-token"
  }'
```

Check server logs for the console mail body (credentials).

## Frontend

In portfolio HTML set:

```js
const PMS_TRIAL_API = {
  url: 'https://<your-api-host>/api/pms/trial',
  turnstileSiteKey: '0x4AAAAAAG1jqdr1Xp0Ci-vd',
};
```

Sitekey is public; secret stays in backend env only.
