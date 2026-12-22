# Labs · chạy local, offline mặc định

Mỗi lab là một thư mục nhỏ chạy bằng Node. **Mặc định không cần mạng, không cần API key:** các lab dùng model giả lập (FakeModel) với lỗi được dàn dựng sẵn, để bạn thấy cơ chế (vòng lặp agent, retry, circuit breaker, hook, RAG…) một cách lặp lại được. Hướng dẫn từng bước nằm ở trang học của từng checkpoint.

## Bắt đầu

```sh
cd labs
npm install
npm run check      # Node ≥ 20, thư viện, dữ liệu mẫu, chạy thử nhanh từng lab
```

Kết quả mong đợi: toàn bộ ✔. Dòng ⚠ ở CP4 nghĩa là bài tập `detectOscillation` chưa làm; nó sẽ thành ✔ khi bạn làm xong CP4 Phần B.

## Bản đồ lab

| Thư mục | Checkpoint | Lệnh chính |
|---|---|---|
| `cp1-prompt/` | CP1 Prompt production | `cd cp1-prompt && node run.mjs --prompt prompt.v2.md --print US-102` · `node validate.mjs outputs/v2` |
| `cp2-skill/` | CP2 Skill | `node cp2-skill/check-skill.mjs <thư-mục-skill>` |
| `cp3-mcp/` | CP3 MCP | `npm run cp3:test` |
| `cp4-agent/` | CP4 Agent loop | `npm run cp4:all` · `npm run cp4 -- --scenario loop` · `npm run cp4:eval` |
| `cp5-multi-agent/` | CP5 Multi-agent | `npm run cp5 -- --story US-102` |
| `cp6-orchestrator/` | CP6 Orchestrator + evaluator | `npm run cp6 -- --story US-102 --inject timeout` |
| `cp7-workflow/` | CP7 Workflow production | `npm run cp7 -- --flaky 0.5` · `npm run cp7 -- --kill-switch` · `npm run cp7:compare` · `npm run cp7:cost` |
| `cp8-harness/` | CP8 Harness (nhận biết) | `npm run cp8:test` · `npm run cp8:test -- --harness antigravity` |
| `cp9-rag/` | CP9 RAG (nhận biết) | `npm run cp9 -- ask "…"` · `npm run cp9:eval` |
| `shared/` | Dữ liệu và thư viện dùng chung | 10 user story giả lập của "ShopMini", 6 tài liệu chính sách, schema, router, retry/circuit breaker |
| `antigravity/` | Cho người dùng Gemini | `npm run antigravity -- mcp` (CP3) · `npm run antigravity -- hooks` (CP8) |

Mọi dữ liệu là **giả lập**. Kết quả chạy được ghi vào `out/` và `traces/` trong từng lab; xoá thoải mái.

## Dùng Claude API thật (tuỳ chọn, tốn phí)

Chỉ CP1, CP4 và CP9 có chế độ gọi Claude thật. Các lab còn lại cố ý chạy offline.

1. Đăng nhập một lần: `ant auth login` (Anthropic CLI, đăng nhập bằng trình duyệt, không cần tạo key). Cách thay thế: đặt biến môi trường `ANTHROPIC_API_KEY`.
2. Nếu bạn đang dùng Claude Code và nó báo phiên `/login` **sắp hết hạn hoặc đã hết**, chạy `/login` lại trước khi làm tiếp. Nếu không, Claude Code có thể tự chuyển sang đăng nhập Console ở bước 1 mà không hỏi, gửi hội thoại tới tổ chức Console đó và tính phí API.
3. Model được pin trong `shared/config.json` (`claude-opus-5-5`, effort `medium`). Request bật **fallback phía server** (`fallbacks: "default"`): nếu model chính dừng vì bộ lọc an toàn (`stop_reason: "refusal"`), API tự chạy lại bằng model dự phòng phù hợp. Đổi model = sửa file này qua review rồi chạy lại eval.

## Quy tắc an toàn

- **Không** đưa dữ liệu, tài liệu hay mã nguồn công ty vào license AI cá nhân. Lab chỉ dùng dữ liệu giả lập.
- **Không** viết API key vào code, prompt, trace hay commit. `.gitignore` đã chặn `.env`, `out/`, `traces/`.
- Đọc kỹ mọi skill, hook, MCP server tải từ nơi khác trước khi chạy: chúng chạy bằng quyền của bạn.
