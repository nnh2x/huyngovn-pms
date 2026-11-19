# PMS PR Bot

Tự động hóa theo quy ước branch `feature/PMS-xxx-*`:

1. **Review** — `npm ci`, `build:be`, `test:be`, `e2e:smoke` (mặc định); heuristic secret scan; `gh pr review` APPROVE hoặc REQUEST_CHANGES  
2. **Merge** — squash + xóa branch (bật trong `bot.config.json`)  
3. **Jira** — sau khi PR merged: comment + chuyển trạng thái **Done**

## Chạy local

```bash
# Cần: gh auth login, .env gốc (Jira) cho bước đóng ticket

PR_NUMBER=1 npm run bot:review    # exit 1 nếu check fail
PR_NUMBER=1 BOT_AUTO_MERGE=1 npm run bot:merge
PR_NUMBER=1 npm run bot:jira-close

# Hoặc review → merge → Jira (local, cẩn thận)
PR_NUMBER=1 npm run bot:pipeline
```

## GitHub Actions

| Workflow | Kích hoạt |
|----------|-----------|
| `.github/workflows/pr-bot.yml` | PR mở / cập nhật |
| `.github/workflows/jira-on-merge.yml` | PR đã merge |

**Secrets** (repo → Settings → Secrets):

| Secret | Dùng cho |
|--------|----------|
| `JIRA_EMAIL` | Đóng ticket |
| `JIRA_API_TOKEN` | Đóng ticket (**bắt buộc** — [Atlassian API tokens](https://id.atlassian.com/manage-profile/security/api-tokens)) |
| `PMS_BOT_GH_TOKEN` (optional) | PAT `repo` — cho phép **APPROVE** PR từ Actions (mặc định `GITHUB_TOKEN` chỉ được gửi **comment**) |

`GITHUB_TOKEN`: merge/review comment. Formal APPROVE trên Actions cần PAT hoặc bot comment-only (checks vẫn chạy).

## Cấu hình

`bot.config.json`:

- `autoMerge` — `false` nếu chỉ muốn review, merge tay  
- `jiraDoneTransition` — mặc định `"Done"` (PMS workflow)  
- `checks` — bật/tắt build/test; `e2eSmokeBackend` chạy `npm run e2e:smoke -w backend`

## Lưu ý

- Bot **không** thay Bugbot/AI sâu; bổ sung CI + approve có quy tắc.  
- Branch protection: cần cho phép GITHUB_TOKEN merge (hoặc dùng PAT trong secret nếu policy chặn).  
- Ticket chỉ đóng khi PR **đã merge** (workflow `jira-on-merge`).