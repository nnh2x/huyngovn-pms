# Codex — quản lý token (Cursor điều phối)

## Cấu hình hiện tại

- Model (config): `gpt-5.6-sol`, `model_reasoning_effort = low` — **giữ low** cho backlog ticket.
- **1 ticket = 1 lần chạy** (PMS-40 → PR → dừng).

## Quy tắc tiết kiệm

| Làm | Không làm |
|-----|-----------|
| Đọc `AGENTS.md` + `BACKLOG-HANDOFF` | Đọc cả repo / refactor |
| Một Jira key / một PR | PMS-37–40 trong một prompt |
| `jira:show` một issue | Explore open-ended |
| Dừng sau khi có URL PR | Tự làm ticket kế khi PR trước chưa merge |

## Lệnh Cursor gửi việc cho Codex

```bash
codex queue --thread <SESSION_UUID> --message "..." --resume
```

Session gần nhất (huyngovn-pms TUI): xem `~/.codex/session_index.jsonl` dòng cuối hoặc tab Codex đang mở.

## Theo dõi

- Codex CLI **không** hiển thị quota còn lại trong `doctor` — xem trên **Codex Desktop / tài khoản OpenAI**.
- Sau mỗi ticket: cập nhật bảng owner trong `CODEX-LANE.md`.

## Hàng đợi (đề xuất)

1. ~~PMS-37–39~~ — Done (#26–#28)  
2. **PMS-40** ← đang giao (Codex)  
3. Cursor: **PMS-41–43** sau khi PMS-40 merge  
4. Codex: **PMS-44** (FE) sau PMS-41–43  