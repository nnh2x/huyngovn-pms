# Agent instructions — huyngovn-pms

## Context

- Jira Cloud: `https://huyngovn.atlassian.net`
- Project key: **PMS**
- Repo: monorepo `backend/` (NestJS), `frontend/` (Vite), `tools/jira/` (CLI)

## Documentation traceability (doc-first)

**Source of truth (highest priority first):**

1. **Confluence** — FRD / SRS / Use Case linked from the Jira RTM block (`PMS-xxx-FRD`, etc.).
2. **Jira** issue — description §6 Business Rules, §7 Acceptance Criteria, scope bullets.
3. **`docs/specs/PMS-xxx-*.md`** — snapshot for the **current branch** (frozen when work starts).
4. **`docs/BACKLOG-HANDOFF.md`**, **`docs/CODEX-LANE.md`** — pipeline only (next ticket, migration pointer, owner). **Not a spec.**

Before implementation on a branch:

1. `npm run jira:show -- PMS-xxx` (or MCP `getJiraIssue`).
2. Read Confluence artifacts from the issue RTM (MCP `searchConfluence` / `getConfluenceContent`).
3. Copy `docs/specs/PMS-000-template.md` → `docs/specs/PMS-xxx-<slug>.md`, fill traceability + AC table, commit in the same PR or first commit on the branch.

While coding:

- DTO fields, enums, statuses, and error semantics **match FRD/SRS** naming.
- Do not implement behaviour outside the ticket scope; missing spec → Jira/Confluence comment first.

PR body should include an **AC → verification** table (tests or e2e smoke steps), aligned with the spec snapshot.

## Before coding

1. Complete **Documentation traceability** steps for the issue key.
2. Branch name must include issue key: `feature/PMS-123-short-title`.
3. Commit message prefix: `PMS-123: ...`
4. Migration timestamp **+100000** vs newest file in `backend/src/database/migrations/`.

## Conventions

- No secrets in code; use `.env` only (never commit).
- Business logic: NestJS modules under `backend/src/`; UI under `frontend/src/`.
- Prefer small PRs mapped 1:1 to Jira sub-tasks when possible.

## After implementation

- Add Jira comment with summary + PR link (+ link to `docs/specs/PMS-xxx-*.md` when present).
- **PMS PR Bot** (`.github/workflows/pr-bot.yml`) — CI gate, optional auto-merge, Jira on merge — `tools/pr-bot/README.md`.
- **PMS PR Agent** (`.github/workflows/pr-agent-review.yml`) — LLM advisory review on each PR update — `tools/pr-agent/README.md` (secret `XAI_API_KEY` / `AGENT_REVIEW_API_KEY`).
- Do not change Jira workflow/status unless the user asks (bot is explicit automation).