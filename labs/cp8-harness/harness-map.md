# Bản đồ harness (harness-map.md)

> Điền cột **Mock project của bạn**. Chưa có thì ghi "chưa có" + hướng làm (một dòng). Đưa bảng này vào README của project dưới tên **"Kiến trúc runtime"**: mentor sẽ hỏi theo từng dòng.
> Hai cột đầu đã điền sẵn để tham khảo.

| Bộ phận | Claude Code | Agent lab CP4 (`labs/cp4-agent/`) | Mock project của bạn |
|---|---|---|---|
| **Loop controller**: gọi model, đọc `stop_reason`, quyết định chạy tiếp | Vòng lặp của phiên làm việc | Vòng `for` + `switch (stop_reason)` trong `agent.mjs` | |
| **Tool registry + executor**: liệt kê tool, validate tham số, thực thi, trả kết quả | Read, Edit, Bash, Grep… + tool MCP | `tools.mjs` + `runToolSafely()` | |
| **Context manager**: dựng request mỗi lượt, cắt/compact khi đầy | Auto-compact, `/compact`, `/clear` | Mảng `messages` | |
| **Skill loader**: hiện tên + mô tả skill, nạp SKILL.md khi được chọn | `.claude/skills/`, `~/.claude/skills/` | *(không có)* | |
| **Permissions + hooks**: allow / ask / deny, kiểm tra cố định trước/sau tool | `settings.json`: `permissions`, `hooks` | Allow-list đường dẫn ghi file (`out/`) | |
| **Limits**: số vòng, thời gian, token, chi phí, phát hiện lặp | Giới hạn lượt, timeout, ngân sách | `LIMITS` + `guards.mjs` | |
| **State + memory**: kế hoạch, tiến độ, sự kiện ngoài hội thoại | `CLAUDE.md`, TODO list, file tiến độ | `out/<story>.progress.json` | |
| **Tracer**: ghi mọi model call, tool call, quyết định, giới hạn | Transcript, chế độ debug | `traces/*.jsonl` | |

## Câu hỏi tự kiểm tra trước buổi với mentor

1. Trong project của bạn, giới hạn nào nằm trong **prompt** mà lẽ ra phải nằm trong **code của harness**?
2. Skill/tool nào của bạn cần shell hoặc đọc file? Harness bạn dùng có cấp đủ tool đó không?
3. Ở CP2 bạn ghi chú điều gì là "bắt buộc luôn xảy ra"? Nó đã thành **hook** hay **permission** chưa?
