# 🧰 Tuần 0 · Chuẩn bị

Mục tiêu tuần 0 (**1,5–2 giờ**): máy cá nhân chạy được mọi lab, AI tool sẵn sàng, biết điểm xuất phát của mình, có vài ý tưởng project. Không cần học trước nội dung nào.

## Checklist tuần 0

- [ ] Đọc **quy tắc dữ liệu** bên dưới (bắt buộc, 2 phút)
- [ ] AI license cá nhân đã kích hoạt; AI coding tool chạy được trong VS Code/terminal
- [ ] Cài **Git**, **Node.js LTS (≥ 20)**, **VS Code**
- [ ] **Fork** repo về tài khoản GitHub của mình, clone bản fork, chạy `cd labs && npm install && npm run check`: tất cả **✔** (một dòng **⚠** ở CP4 là bài tập chưa làm, bình thường)
- [ ] Chạy trang web này ở máy: `node tools/serve.mjs` (hoặc mở link GitHub Pages mentor gửi)
- [ ] Làm **quiz đầu vào** (15 câu CP1–CP4) ở trang [Ôn tập](#/review), ghi lại điểm
- [ ] Ghi **2–3 ý tưởng** mock project (xem [Mock Project](#/p/project))
- [ ] Điền **hồ sơ** ở trang [Tiến độ của tôi](#/progress) (tên, vai trò, mentor)

## Quy tắc dữ liệu

:::danger Không đưa dữ liệu công ty vào AI license cá nhân
Chương trình dùng **license cá nhân** và **máy cá nhân**. Vì vậy:
- **Không** dán mã nguồn, tài liệu, dữ liệu khách hàng, thông tin nội bộ của dự án công ty vào AI tool cá nhân.
- Mock project dùng **dữ liệu giả lập** (như `labs/shared/`) hoặc dữ liệu công khai. Bài toán có thể lấy cảm hứng từ công việc thật, nhưng **dữ liệu phải là giả**.
- **Không commit secret** (API key, token, mật khẩu) vào git. Dùng biến môi trường; file `.env` phải nằm trong `.gitignore`.
- Mọi thứ chạy **local**: không cần cloud, CI hay server.
:::

## 1. Cài đặt môi trường (~30')

| Công cụ | Phiên bản | Kiểm tra |
|---|---|---|
| **Git** | mới nhất | `git --version` |
| **Node.js** | LTS ≥ 20 (khuyến nghị 22 hoặc 24) | `node -v` |
| **VS Code** | mới nhất | mở được thư mục repo |
| **AI coding tool** | theo license của bạn | xem mục 2 |

**Lấy repo:** mở [trang repo](https://github.com/viet2109/l3_ai_training), bấm **Fork** để có bản riêng trong tài khoản của bạn, rồi clone **bản fork đó**. Bài làm lab được commit vào bản fork, và mỗi commit là một link evidence để gửi mentor.

```sh title="Clone bản fork và kiểm tra môi trường lab"
git clone https://github.com/<tên-github-của-bạn>/l3_ai_training
cd l3_ai_training/labs
npm install          # cài thư viện cho các lab (MCP SDK, Anthropic SDK…)
npm run check        # kiểm tra Node, thư viện, dữ liệu mẫu, chạy thử nhanh từng lab
```

```sh title="Chạy trang web học ở máy (từ thư mục gốc repo)"
node tools/serve.mjs     # mở http://localhost:5173
```

:::note Hai repo, hai mục đích
- **Bản fork này** (công khai): chỉ chứa bài làm lab với dữ liệu giả.
- **Mock project**: tạo một repo **riêng, để private**, và mời mentor làm collaborator (xem [Mock Project](#/p/project)).

Khi mentor cập nhật nội dung: bấm **Sync fork** trên GitHub, rồi chạy `git pull` ở máy.
:::

:::tip Không có quyền cài đặt?
Trang web có bản **1 file HTML** (`dist/l3-companion.html`) mở trực tiếp bằng trình duyệt, không cần server. Lab thì vẫn cần Node.js.
:::

## 2. Chọn AI tool và bảng ánh xạ khái niệm

Nội dung chương trình dùng **Claude Code** làm công cụ tham chiếu. Dùng **Gemini** thì cài **Google Antigravity**: bài học, quiz và lab giống hệt nhau, chỉ khác chỗ đặt file cấu hình. CP2, CP3, CP4 và CP8 có khung **"Dùng Antigravity (Gemini)"** ở đúng chỗ cần đổi.

| Khái niệm (roadmap) | Claude Code | Antigravity (Gemini) | Công cụ khác (tên gọi đổi theo phiên bản) |
|---|---|---|---|
| Bộ nhớ dự án | `CLAUDE.md` (`/init` để tạo) | `AGENTS.md` hoặc `GEMINI.md` | "rules", "custom instructions" (ví dụ `.github/copilot-instructions.md`) |
| Skill | `.claude/skills/<tên>/SKILL.md` | `.agents/skills/<tên>/SKILL.md` | Nhiều công cụ đã hỗ trợ chuẩn mở Agent Skills; nếu chưa: rules theo ngữ cảnh |
| MCP server | `.mcp.json` hoặc `claude mcp add` | `.agents/mcp_config.json` hoặc `agy mcp add` | Cấu hình MCP riêng (ví dụ `.vscode/mcp.json`, `.cursor/mcp.json`) |
| Subagent | `.claude/agents/<tên>.md` | `.agents/agents/<tên>.md` | "custom agents"/"agent mode" nếu có |
| Hook | `hooks` trong `.claude/settings.json` | `.agents/hooks.json` (**cách chặn khác**, xem [CP8](#/m/cp8)) | Nếu không có: dùng git hooks / script bọc ngoài |
| Permissions | `permissions` allow/ask/deny, `/permissions` | allow/ask/deny trong `~/.gemini/antigravity-cli/settings.json`, `/permissions` | Chế độ phê duyệt lệnh/sửa file của công cụ |
| Plan mode | Shift+Tab chuyển chế độ | `/plan` | Chế độ "ask"/"plan" nếu có |

:::details Claude Code: cài đặt và lệnh hay dùng
- **Cài đặt**: xem [hướng dẫn chính thức](https://code.claude.com/docs/en/setup). Trên Windows, Claude Code cần **Git for Windows**.
- **Đăng nhập**: chạy `claude` trong thư mục dự án, đăng nhập bằng tài khoản Claude (gói Pro/Max có Claude Code).
- **Lệnh hay dùng**: `/init` (tạo CLAUDE.md) · `/clear` (phiên mới, dùng khi chạy trigger test) · `/compact` (tóm tắt ngữ cảnh) · `/mcp` (xem MCP server) · `/agents` (quản lý subagent) · `/permissions` · `/hooks` · `/model` · **Esc** (dừng) · **Shift+Tab** (đổi chế độ: hỏi trước / tự sửa / plan).
:::

:::details Antigravity (Gemini): cài đặt và lệnh hay dùng
- **Đừng cài nhầm Gemini CLI.** Từ 18/06/2026, gói miễn phí và Google AI Pro/Ultra dùng **Antigravity CLI** (lệnh `agy`); Gemini CLI cũ chỉ còn cho tổ chức có Gemini Code Assist hoặc API key trả phí. Nhiều bài hướng dẫn trên mạng chưa cập nhật.
- **Web chat Gemini không đủ**: các lab cần agent đọc file và chạy lệnh trên máy bạn.
- **Cài đặt**: theo [trang chính thức](https://antigravity.google/docs/getting-started/?tab=cli) (Windows 10/11, macOS, Linux), rồi kiểm tra bằng `agy --version`.
- **Mở phiên**: chạy `agy` ở **thư mục gốc repo**, đăng nhập tài khoản Google cá nhân, xác nhận tin cậy thư mục.
- **Khi học, dùng chế độ `default`** (đổi bằng Shift+Tab hoặc `/config`). Nếu máy hỗ trợ, `agy` mở sẵn ở chế độ `auto`: tự sửa file và tự chạy lệnh trong sandbox, nên bạn sẽ không thấy bước xin phép mà CP3 và CP8 muốn bạn quan sát.
- **Lệnh hay dùng**: `/new` hoặc `/clear` (phiên mới, dùng khi chạy trigger test) · `/compact` · `/context` · `/skills` · `/mcp` · `/agents` · `/permissions` · `/hooks` · `/model`.
- **Học chung với bạn dùng Claude Code?** Viết quy tắc dự án vào `AGENTS.md`, rồi tạo `CLAUDE.md` chỉ có một dòng `@AGENTS.md`. Hai công cụ đọc cùng một nội dung.
- Phần Antigravity trong site viết theo tài liệu chính thức (12/2026) và **chưa được chạy thử trên Antigravity thật**. Thấy khác thì tin tài liệu của Google và báo mentor.
:::

## 3. Lab chạy offline, Claude API là tuỳ chọn

Mọi lab đều chạy được **không cần API key**: agent/orchestrator dùng **FakeModel** (model giả lập trả lời theo kịch bản) để bạn thấy rõ từng cơ chế mà **không tốn tiền**. Phần "chạy với Claude thật" chỉ là **tuỳ chọn 🟢**.

:::warn Muốn chạy lab với Claude API thật (tuỳ chọn)
- API được tính phí qua **tài khoản Claude Console**, **tách biệt** với gói Claude Pro/Max. Gói Pro không gồm API credit; một số gói (Max, Team) có credit API hằng tháng nhận qua phần Billing, [xem điều kiện](https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers).
- Cách đăng nhập ưu tiên: `ant auth login` (Anthropic CLI, đăng nhập bằng trình duyệt, không cần tạo key). Trên Windows cài `ant` từ [GitHub releases](https://github.com/anthropics/anthropic-cli/releases) hoặc `go install`. Cách thay thế: đặt biến môi trường `ANTHROPIC_API_KEY`.
- **Quan trọng nếu dùng Claude Code:** khi Claude Code báo phiên `/login` của nó **sắp hết hạn hoặc đã hết**, hãy chạy `/login` lại **trước khi** làm tiếp. Nếu không, Claude Code có thể tự chuyển sang đăng nhập Console mà không hỏi: hội thoại sẽ được gửi tới tổ chức Console đó và **bị tính phí API**.
- Đặt **giới hạn chi tiêu** trong Console trước khi chạy.
:::

## 4. Quiz đầu vào (15')

Vào [Ôn tập trắc nghiệm](#/review), chọn **CP1–CP4**, cấp độ 🔴 + 🟡, **15 câu**. Làm **trước khi học**, ghi điểm vào hồ sơ hoặc gửi mentor.

- Điểm thấp là **bình thường**: đây là điểm xuất phát, không phải bài kiểm tra.
- Cuối tuần 2 làm lại đúng bộ này để thấy mình tiến bộ bao nhiêu.

## 5. Kick-off 1:2 với mentor (45')

- Giới thiệu: vai trò, dự án đang làm, kinh nghiệm dùng AI.
- Chốt **lịch cố định**: 2 buổi tối + 1 buổi cuối tuần, giờ checkpoint.
- Chốt **kênh hỏi đáp** (nhóm chat 3 người) và **cách nộp evidence** (link repo/ảnh vào Google Sheet theo dõi).
- Mentee kể 2–3 ý tưởng project, mentor góp ý hướng thu hẹp.
