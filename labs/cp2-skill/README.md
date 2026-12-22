# Lab CP2 · Skill `testcase-writer`

| File | Dùng để |
|---|---|
| `testcase-writer/` | Skill mẫu: `SKILL.md`, `references/test-design.md`, `scripts/validate_cases.mjs`, `assets/` |
| `check-skill.mjs` | Linter cho skill folder: name, description, body, file được nhắc tới, script nguy hiểm |
| `trigger-tests.md` | 20 câu có nhãn để kiểm chứng description |
| `results.md` | Mẫu ghi kết quả skill của bạn vs baseline |

```sh
# từ gốc repo thực hành
mkdir -p .claude/skills && cp -r labs/cp2-skill/testcase-writer .claude/skills/
node labs/cp2-skill/check-skill.mjs .claude/skills/testcase-writer

# thử script tất định của skill trên một file mẫu (ví dụ output của lab CP4)
node labs/cp2-skill/testcase-writer/scripts/validate_cases.mjs labs/cp4-agent/out/US-102.testcases.json
```

Trên Windows (PowerShell) thay `cp -r` bằng `Copy-Item -Recurse labs/cp2-skill/testcase-writer .claude/skills/`.

Dùng Antigravity: thay `.claude/skills` bằng `.agents/skills` trong các lệnh trên.
**Lưu ý an toàn:** skill chạy bằng quyền của agent, tức là quyền của bạn. Đọc kỹ SKILL.md và mọi script trước khi cài skill tải từ nơi khác; `check-skill.mjs` cảnh báo các thao tác cần review (xoá file, gọi mạng, đọc secret, chạy shell).
