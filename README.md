# huyngovn-pms

Monorepo **Purchasing Management System (PMS)** — Jira [project PMS](https://huyngovn.atlassian.net/jira/software/projects/PMS).

| Folder | Stack |
|--------|--------|
| `backend/` | NestJS 11, PostgreSQL, TypeORM, Swagger, Terminus health, Pino |
| `frontend/` | React 19 + Vite (shell; UI theo từng task) |
| `tools/jira/` | CLI Jira Cloud (token trong `.env` gốc) |

## Quick start (PMS-16)

```bash
# Postgres (port 15432)
docker compose up -d postgres

cp backend/.env.example backend/.env
npm install
npm run db:migrate -w backend

npm run dev:be   # http://localhost:3000/api/docs
npm run dev:fe   # http://localhost:5173
```

Health: `GET http://localhost:3000/api/v1/health`  
Swagger: `http://localhost:3000/api/docs`

QA smoke (in-memory DB, no Postgres): `npm run e2e:smoke`  
CI: workflow **PMS E2E Smoke** + `e2e:smoke` trong **PMS PR Bot**.

## Jira

- Agent: Atlassian MCP trong Cursor.
- CLI: `cp .env.example .env` (root) → `JIRA_API_TOKEN`, rồi `npm run jira:show -- PMS-16`.

Branch: `feature/PMS-xxx-mo-ta-ngan` · Commit: `PMS-xxx: ...`

## Docs

- `AGENTS.md` — quy ước agent
- `backend/README.md` — NestJS app (generated)
- `deploy/cloud-run/README.md` — deploy backend lên Google Cloud Run (free tier) + Neon + Cloudflare Pages