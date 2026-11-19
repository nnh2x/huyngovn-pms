# PMS PR Agent — AI code review

Chạy khi có Pull Request: đọc diff (`gh`), gọi LLM, đăng **review comment**. Cấu hình qua **`.env` ở root repo** (và GitHub Actions secrets cùng tên biến).

**Không** merge PR, **không** đổi Jira.

## Biến môi trường

| Biến | Bắt buộc | Mặc định |
|------|----------|----------|
| `XAI_API_KEY` | Một trong `XAI_API_KEY` / `AGENT_REVIEW_API_KEY` / `OPENAI_API_KEY` | — |
| `AGENT_REVIEW_BASE_URL` | Không | `https://api.x.ai/v1` |
| `AGENT_REVIEW_MODEL` | Không | `grok-4.7` |
| `AGENT_REVIEW_MAX_DIFF_CHARS` | Không | `150000` |
| `AGENT_ISSUE_KEY_PATTERN` | Không | `PMS-\d+` |

Grok: key tại [console.x.ai](https://console.x.ai). OpenAI: đổi `AGENT_REVIEW_BASE_URL` + `OPENAI_API_KEY`.

## Local

```bash
cp .env.example .env   # set XAI_API_KEY=...
gh auth login
PR_NUMBER=2 npm run agent:review
```

## GitHub Actions

Workflow `.github/workflows/pr-agent-review.yml` — **bắt buộc** secret (nếu không có, workflow **skip** review, không fail):

- `XAI_API_KEY` hoặc `AGENT_REVIEW_API_KEY` (repository secret)
- Tuỳ chọn: `AGENT_REVIEW_MODEL`, `AGENT_REVIEW_BASE_URL` (repository secrets/variables)

Local dùng file `.env`; CI chỉ dùng env inject từ GitHub.

## Jira

Branch `feature/PMS-xxx-pr-agent-review` theo quy ước repo.