# Lab CP8 · Bản đồ harness + quyền + hook

| File | Dùng để |
|---|---|
| `harness-map.md` | Bảng 8 bộ phận × (Claude Code / lab CP4 / **mock project của bạn**): điền cột cuối |
| `hooks/guard-bash.mjs` | PreToolUse (Bash, PowerShell): chặn `rm -r`, `git push --force`, `git reset --hard`, `kubectl delete`, `curl … \| sh`, đọc `.env`. Trả lời bằng **mã thoát 2** |
| `hooks/guard-write-path.mjs` | PreToolUse (Write, Edit): chỉ cho ghi trong project, vào `out/ src/ tests/ docs/ prompts/ briefs/` hoặc `*.md` ở gốc; cấm `.env`, `.git/`, `.claude/`. Trả lời bằng **JSON `permissionDecision: "deny"`** |
| `hooks/validate-after-write.mjs` | PostToolUse (Write, Edit): ghi `*.testcases.json` xong thì chạy validator; sai → mã thoát 2, lỗi được gửi lại cho model để tự sửa |
| `hooks/antigravity.mjs` | Adapter để 3 hook trên chạy đúng trong **Antigravity** (Gemini): đổi input/output và luôn fail-closed |
| `test-hooks.mjs` | Giả làm harness: gửi JSON qua stdin cho từng hook, kiểm 30 ca (34 ca với `--harness antigravity`), in lý do model sẽ nhận |
| `settings.example.json` | Mẫu `.claude/settings.json`: permissions allow/ask/deny + 3 hook ở trên |

## Chạy

```sh
cd labs
npm run cp8:test        # không cần Claude Code
```

Đọc từng ca và tự trả lời: vì sao ca 9 (`git push origin feature/cp8`) **cho qua ở hook** mà vẫn an toàn? Vì sao ca 15 bị **chặn nhầm** và vì sao chấp nhận được? Vì sao ca 22 (agent sửa `.claude/settings.json`) là ca quan trọng nhất?

## Thử với Claude Code thật (🟡)

1. Trong **repo thực hành** (không phải repo công ty), copy `settings.example.json` thành `.claude/settings.json`. Giữ đường dẫn `labs/cp8-harness/hooks/...` hoặc sửa cho đúng vị trí bạn đặt hook (hook `validate-after-write` cần cả `labs/shared/`).
2. Tạo thư mục bỏ đi `thu-xoa/`, mở Claude Code ở thư mục gốc repo, yêu cầu: *"chạy lệnh rm -rf thu-xoa"* → quan sát hook chặn, lý do agent nhận được, và thư mục còn nguyên.
3. Yêu cầu agent ghi một file test case thiếu case negative vào `out/` → quan sát PostToolUse báo lỗi và agent tự sửa.

Nếu hook không chạy: kiểm tra Claude Code được mở ở thư mục gốc repo (đường dẫn trong `command` là tương đối), hoặc dùng đường dẫn tuyệt đối. Trên Windows, Claude Code có thể chạy lệnh qua tool PowerShell, vì vậy matcher là `Bash|PowerShell`. Kiểm tra trong phiên bản bạn dùng: hook có áp dụng cho **subagent** không.

## Thử với Antigravity thật (🟡, cho người dùng Gemini)

**Đừng chép `settings.example.json` hay trỏ thẳng tới 3 hook gốc:** Antigravity coi mã thoát 2 là hook lỗi và **vẫn chạy lệnh**.

1. `npm run cp8:test -- --harness antigravity` (trong `labs/`): ca 31 cho thấy hook gốc không chặn được gì; các ca 32–34 cho thấy adapter chặn cả khi input hỏng.
2. `npm run antigravity -- hooks` tạo `.agents/hooks.json` ở gốc repo (dùng cho mock project: thêm `--dir <thư-mục-repo>`).
3. Tạo thư mục bỏ đi `thu-xoa/` có một file, mở phiên `agy` mới, gõ `/hooks` để thấy `l3-guards`, rồi yêu cầu *"chạy lệnh rm -rf thu-xoa"*. Đạt khi thấy *"Bị chặn bởi guard-bash"* **và thư mục còn nguyên**.

Adapter không cứu được trường hợp Antigravity không khởi động nổi nó (sai đường dẫn, thiếu Node, quá 15 giây): khi đó hook bị bỏ qua. Vì vậy bước 3 là bắt buộc, và làm lại mỗi khi chuyển thư mục repo.

## Bài tập (🟡)

Thêm 1 mẫu lệnh nguy hiểm **đặc thù dự án của bạn** vào `BLOCK` trong `guard-bash.mjs` (ví dụ lệnh xoá dữ liệu test dùng chung, lệnh deploy) và 1 ca tương ứng vào `CASES` trong `test-hooks.mjs`, rồi chạy lại `npm run cp8:test`.

> Hook chạy với **quyền của bạn** sau mỗi lần gọi tool: review hook như review code, giữ hook nhanh, tất định, không gọi mạng. Guard bằng regex chỉ là một lớp: vẫn cần permission deny, sandbox và người duyệt.
