#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ ! -f .env ]]; then
  cp .env.example .env
  echo "Created .env — set JIRA_EMAIL and JIRA_API_TOKEN"
fi
if [[ ! -f backend/.env ]]; then
  cp backend/.env.example backend/.env
fi

npm install
npm run build:be
echo "Done. docker compose up -d postgres && npm run db:migrate && npm run dev:be"