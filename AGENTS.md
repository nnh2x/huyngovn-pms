# Agent instructions — huyngovn-pms

## Context

- Jira Cloud: `https://huyngovn.atlassian.net`
- Project key: **PMS**
- Repo: monorepo `backend/` (NestJS), `frontend/` (Vite), `tools/jira/` (CLI)

## Before coding

1. Read the Jira issue (MCP Atlassian or `npm run jira:show -- PMS-xxx`).
2. Branch name must include issue key: `feature/PMS-123-short-title`.
3. Commit message prefix: `PMS-123: ...`

## Conventions

- No secrets in code; use `.env` only (never commit).
- Business logic: NestJS modules under `backend/src/`; UI under `frontend/src/`.
- Prefer small PRs mapped 1:1 to Jira sub-tasks when possible.

## After implementation

- Add Jira comment with summary + PR link when available.
- **PMS PR Bot** (`.github/workflows/pr-bot.yml`) — CI gate, optional auto-merge, Jira on merge — `tools/pr-bot/README.md`.
- **PMS PR Agent** (`.github/workflows/pr-agent-review.yml`) — LLM advisory review on each PR update — `tools/pr-agent/README.md` (secret `XAI_API_KEY` / `AGENT_REVIEW_API_KEY`).
- Do not change Jira workflow/status unless the user asks (bot is explicit automation).