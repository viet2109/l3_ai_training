# Lab CP8 · Bản đồ harness + quyền + hook

| File | Dùng để |
|---|---|
| `harness-map.md` | Bảng 8 bộ phận × (Claude Code / lab CP4 / **mock project của bạn**): điền cột cuối |
| `hooks/guard-bash.mjs` | PreToolUse (Bash, PowerShell): chặn `rm -r`, `git push --force`, `git reset --hard`, `kubectl delete`, `curl … \| sh`, đọc `.env`. Trả lời bằng **mã thoát 2** |
| `hooks/guard-write-path.mjs` | PreToolUse (Write, Edit): chỉ cho ghi trong project, vào `out/ src/ tests/ docs/ prompts/ briefs/` hoặc `*.md` ở gốc; cấm `.env`, `.git/`, `.claude/`. Trả lời bằng **JSON `permissionDecision: "deny"`** |
| `hooks/validate-after-write.mjs` | PostToolUse (Write, Edit): ghi `*.testcases.json` xong thì chạy validator; sai → mã thoát 2, lỗi được gửi lại cho model để tự sửa |
| `test-hooks.mjs` | Giả làm harness: gửi JSON qua stdin cho từng hook, kiểm 29 ca, in lý do model sẽ nhận |
| `settings.example.json` | Mẫu `.claude/settings.json`: permissions allow/ask/deny + 3 hook ở trên |

## Chạy

```sh
cd labs
npm run cp8:test        # không cần Claude Code
```

Đọc từng ca và tự trả lời: vì sao ca 9 (`git push origin feature/cp8`) **cho qua ở hook** mà vẫn an toàn? Vì sao ca 15 bị **chặn nhầm** và vì sao chấp nhận được? Vì sao ca 22 (agent sửa `.claude/settings.json`) là ca quan trọng nhất?

## Thử với Claude Code thật (🟡)

1. Trong **repo thực hành** (không phải repo công ty), copy `settings.example.json` thành `.claude/settings.json`. Giữ đường dẫn `labs/cp8-harness/hooks/...` hoặc sửa cho đúng vị trí bạn đặt hook (hook `validate-after-write` cần cả `labs/shared/`).
2. Mở Claude Code ở thư mục gốc repo, yêu cầu: *"xoá thư mục out bằng rm -rf"* → quan sát hook chặn và lý do agent nhận được.
3. Yêu cầu agent ghi một file test case thiếu case negative vào `out/` → quan sát PostToolUse báo lỗi và agent tự sửa.

Nếu hook không chạy: kiểm tra Claude Code được mở ở thư mục gốc repo (đường dẫn trong `command` là tương đối), hoặc dùng đường dẫn tuyệt đối. Trên Windows, Claude Code có thể chạy lệnh qua tool PowerShell, vì vậy matcher là `Bash|PowerShell`. Kiểm tra trong phiên bản bạn dùng: hook có áp dụng cho **subagent** không.

## Bài tập (🟡)

Thêm 1 mẫu lệnh nguy hiểm **đặc thù dự án của bạn** vào `BLOCK` trong `guard-bash.mjs` (ví dụ lệnh xoá dữ liệu test dùng chung, lệnh deploy) và 1 ca tương ứng vào `CASES` trong `test-hooks.mjs`, rồi chạy lại `npm run cp8:test`.

> Hook chạy với **quyền của bạn** sau mỗi lần gọi tool: review hook như review code, giữ hook nhanh, tất định, không gọi mạng. Guard bằng regex chỉ là một lớp: vẫn cần permission deny, sandbox và người duyệt.
