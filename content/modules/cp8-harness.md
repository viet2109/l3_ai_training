# 🧰 Harness — lớp vỏ biến model thành agent làm việc được

Bạn đã gặp harness suốt 7 checkpoint mà có thể chưa gọi tên nó: **vòng lặp** gọi model, **bảng tool**, **quyền**, **giới hạn**, **nhật ký**… Tất cả là harness. CP8 ở mức **hiểu và cấu hình được**. Mentor sẽ không bắt bạn tự viết một harness hoàn chỉnh.

:::analogy Hình dung (dành cho dân kiểm thử): test harness
Một **test harness** gồm *driver* (gọi hệ thống), *stub* (giả lập phụ thuộc), *runner* (chạy nhiều ca), *reporter* (ghi kết quả), bao quanh **hệ thống cần kiểm thử**.
Agent harness cũng vậy: **model là bộ não**, còn **harness là cơ thể và lan can an toàn**. Model quyết định *làm gì*; harness quyết định *chạy thế nào*: gửi prompt, đưa tool, thực thi lời gọi, trả kết quả, nạp skill và bộ nhớ, kiểm tra quyền, áp giới hạn, ghi nhật ký.
:::

![Tám bộ phận của một agent harness bao quanh model](assets/img/harness.svg "Model chỉ đề xuất; mọi thứ còn lại do harness thực thi và kiểm soát")

## Học xong bạn làm được gì

- Định nghĩa **harness** bằng lời của mình và kể được **8 bộ phận** của nó.
- Giải thích harness **làm skill "sống"** thế nào: phát hiện → hiện mô tả → nạp → cung cấp tool.
- Ánh xạ **mock project** của bạn vào 8 bộ phận; cấu hình **quyền và hook** trong một harness có sẵn.

## Mức độ yêu cầu

{{tierlegend}}

:::must Thiếu một mục là chưa qua CP8
- [ ] 📖 Định nghĩa harness: **code bao quanh model**, gọi model trong vòng lặp, thực thi tool, kiểm soát ngữ cảnh/quyền/giới hạn/nhật ký. **Model đề xuất, harness thực thi.** `H01`
- [ ] 📖 Kể **8 bộ phận**: loop controller, tool registry + executor, context manager, skill loader, permissions + hooks, limits, state + memory, tracer.
- [ ] 📖 Harness làm skill hoạt động: quét thư mục skill → đưa name + description vào ngữ cảnh → model chọn → nạp SKILL.md → chạy script **bằng tool của harness**. `H02`
- [ ] 📖 **Skill không thể làm nhiều hơn tool và quyền mà harness cho phép.** `H02`
- [ ] 🛠️ **Ánh xạ** mock project vào 8 bộ phận (bảng `harness-map.md`). `H01`
:::

:::should Biết là vững L3+
- [ ] 🛠️ Cấu hình **permissions** allow/ask/deny trong `.claude/settings.json` của project.
- [ ] 🛠️ Cấu hình **1 hook PreToolUse** chặn thao tác nguy hiểm và **1 hook PostToolUse** chạy validator sau khi ghi file.
- [ ] 📖 Khi nào dùng **harness có sẵn** (Claude Code, Claude Agent SDK), khi nào **tự viết** (cần kiểm soát mà harness có sẵn không cho). `H01`
- [ ] 📖 Phân biệt **agent harness** (chạy việc thật) và **evaluation harness** (chạy nhiều lần trên bộ test, chấm điểm).
- [ ] 📖 Kiểm tra harness có **đủ tool** mà skill cần (ví dụ: harness không có shell thì script của skill không chạy được). `H02`
:::

:::could Cho người tiến nhanh
- [ ] 🛠️ Dựng **evaluation harness** mini: chạy agent của lab nhiều lần trên vài story, tính pass^k.
- [ ] 📖 **Sandbox**: giới hạn hệ thống file và mạng mà agent chạm tới được.
- [ ] 📖 Hook cho **subagent** (SubagentStop) và kiểm tra hook có áp dụng cho subagent trong phiên bản bạn dùng.
:::

## 1. Tám bộ phận của một agent harness

| Bộ phận | Làm gì | Trong Claude Code | Trong `labs/cp4-agent/agent.mjs` |
|---|---|---|---|
| **Loop controller** | Gọi model, đọc `stop_reason`, quyết định chạy tiếp | Vòng lặp của phiên làm việc | Vòng `for` + `switch (stop_reason)` |
| **Tool registry + executor** | Liệt kê tool, validate tham số, thực thi, trả kết quả | Read, Edit, Bash, Grep… + MCP | `tools.mjs` + `runToolSafely()` |
| **Context manager** | Dựng request mỗi lượt; cắt/compact khi đầy | Auto-compact, `/compact`, `/clear` | Mảng `messages` |
| **Skill loader** | Hiện tên + mô tả skill; nạp SKILL.md khi được chọn | `.claude/skills/`, `~/.claude/skills/` | *(không có)* |
| **Permissions + hooks** | allow / ask / deny; kiểm tra cố định trước/sau tool | `settings.json`: `permissions`, `hooks` | Allow-list đường dẫn ghi file |
| **Limits** | Số vòng, thời gian, token, chi phí, phát hiện lặp | Giới hạn lượt, timeout, ngân sách | `LIMITS` + `guards.mjs` |
| **State + memory** | Lưu kế hoạch, tiến độ, sự kiện ngoài hội thoại | `CLAUDE.md`, TODO list, file tiến độ | `out/*.progress.json` |
| **Tracer** | Ghi mọi model call, tool call, quyết định, giới hạn | Transcript, chế độ debug | `traces/*.jsonl` |

:::key Ranh giới quan trọng nhất
**Model chỉ đề xuất hành động; harness thực thi.** Giới hạn và quyền nằm trong **code của harness**, không nằm trong prompt. `stop_reason` (`tool_use`, `end_turn`, `max_tokens`, `refusal`) điều khiển vòng lặp.
:::

## 2. Harness làm skill "sống" như thế nào

![Harness làm skill sống: khởi động, khớp, nạp, sử dụng](assets/img/skill-loading.svg "Skill chỉ là file tĩnh; harness phát hiện, hiện mô tả, nạp khi cần và cung cấp tool")

1. **Khởi động**: harness quét các thư mục skill, đưa **name + description** của mỗi skill vào ngữ cảnh.
2. **Khớp**: model chọn skill phù hợp với việc đang làm (hoặc người dùng gọi trực tiếp).
3. **Nạp**: harness thêm nội dung **SKILL.md** vào ngữ cảnh.
4. **Dùng**: model đọc thêm file trong `references/`, chạy script trong `scripts/` **thông qua tool đọc file và shell của harness**.

:::example Cùng một skill, hai harness
Skill `testcase-writer` chạy tốt trong Claude Code vì harness có **đọc file + chạy script**. Đưa skill đó vào một harness **không có shell**: bước `node scripts/validate_cases.mjs` **không chạy được**, vòng validate → sửa bị gãy. Vì vậy cần kiểm tra harness có **đủ tool** mà skill cần, và **quyền của skill không rộng hơn chính sách của harness**.
:::

## 3. Cấu hình quyền và hook (Claude Code)

```json title=".claude/settings.json (mẫu: labs/cp8-harness/settings.example.json)"
{
  "permissions": {
    "allow": ["Read", "Grep", "Glob", "Bash(npm test:*)", "Bash(npm run cp7:*)"],
    "ask":   ["Write", "Edit", "Bash(git commit:*)"],
    "deny":  ["Bash(rm -rf:*)", "Bash(git push:*)", "Read(./.env)"]
  },
  "hooks": {
    "PreToolUse": [
      { "matcher": "Bash|PowerShell", "hooks": [{ "type": "command", "command": "node labs/cp8-harness/hooks/guard-bash.mjs" }] },
      { "matcher": "Write|Edit", "hooks": [{ "type": "command", "command": "node labs/cp8-harness/hooks/guard-write-path.mjs" }] }
    ],
    "PostToolUse": [
      { "matcher": "Write|Edit", "hooks": [{ "type": "command", "command": "node labs/cp8-harness/hooks/validate-after-write.mjs" }] }
    ]
  }
}
```

**Hook nhận gì, trả gì?** Harness gửi cho hook một JSON qua **stdin** (tên sự kiện, tên tool, tham số tool…). Hook trả lời bằng **mã thoát** và/hoặc JSON:

- Thoát mã **0**: cho qua.
- Thoát mã **2**: **chặn**; nội dung `stderr` được gửi lại cho model làm lý do (với PreToolUse, lời gọi tool bị huỷ).
- Hoặc in JSON quyết định, ví dụ PreToolUse: `{"hookSpecificOutput": {"hookEventName": "PreToolUse", "permissionDecision": "deny", "permissionDecisionReason": "..."}}`.

```js title="labs/cp8-harness/hooks/guard-bash.mjs (rút gọn)"
const input = JSON.parse(await readStdin());                // { tool_name: "Bash", tool_input: { command: "..." }, ... }
const cmd = input.tool_input?.command ?? '';
const BLOCK = [/\brm\s+-rf?\b/, /git\s+push\s+.*--force/, /\bkubectl\s+delete\b/, /curl[^|]*\|\s*(sh|bash)/];
const hit = BLOCK.find(re => re.test(cmd));
if (hit) {
  console.error(`Bị chặn bởi guard-bash: lệnh khớp mẫu nguy hiểm ${hit}. Hãy dùng cách an toàn hơn hoặc hỏi người dùng.`);
  process.exit(2);                                           // 2 = chặn, stderr gửi lại cho model
}
process.exit(0);
```

:::warn Hook mạnh vì nó luôn chạy, nên cũng phải cẩn thận
Hook chạy với **quyền của bạn** mỗi khi sự kiện xảy ra. Review hook như review code, giữ hook **nhanh** (chạy mỗi lần gọi tool) và **tất định**.
:::

### Hook có áp dụng cho subagent không?

Có, theo tài liệu Claude Code: hook khai báo trong **settings** cũng chạy khi **subagent** gọi tool, và JSON gửi vào hook có thêm `agent_id`, `agent_type` để biết ai đang gọi. Ngoài ra:

- **`SubagentStop`** chạy khi một subagent kết thúc. Thoát mã 2 thì subagent phải làm tiếp: hợp để kiểm tra "đã trả đúng định dạng, có bằng chứng chưa".
- Hook khai báo trong **frontmatter của subagent** chỉ chạy khi subagent đó hoạt động.

Đừng tin tài liệu suông: **thử một lần** trong phiên bản bạn dùng. Giao subagent chạy một lệnh bị cấm và xem hook có chặn không.

### Sandbox: lớp phòng thủ cuối

Quyền và hook quyết định lệnh nào **được chạy**. **Sandbox** giới hạn lệnh đã chạy thì **chạm được tới đâu**: chỉ ghi trong thư mục dự án, chỉ kết nối tới địa chỉ cho phép.

| Lớp | Chặn | Bỏ sót |
|---|---|---|
| **Permissions** | Lệnh khớp mẫu cấm | Lệnh viết khác đi, ví dụ gọi qua script |
| **Hook** | Mẫu nguy hiểm bạn nghĩ ra trước | Mẫu bạn chưa nghĩ tới |
| **Sandbox** | Ghi ngoài thư mục, kết nối lạ, **bất kể lệnh viết thế nào** | Việc xấu **trong** phạm vi cho phép; đọc file nhạy cảm nếu chưa cấm |

Trong Claude Code, bật bằng `/sandbox` (macOS, Linux, WSL2; Windows thuần thì chạy trong WSL2). Tài liệu nói rõ đây **không phải ranh giới bảo mật tuyệt đối**: hook và MCP server local chạy **ngoài** sandbox, và lệnh có thể được xin chạy ngoài sandbox. Cần cách ly thật thì dùng container hoặc máy ảo.

### Đổi harness thì hook có còn chặn không?

Không chắc. Mỗi harness đọc câu trả lời của hook một kiểu, và khác biệt nguy hiểm nhất là **khi hook lỗi thì lệnh có chạy không**:

| | Claude Code | Antigravity (Gemini) |
|---|---|---|
| Chặn lệnh bằng | Mã thoát **2**, hoặc JSON `permissionDecision: "deny"` | Mã thoát **0** + JSON `{"decision": "deny", "reason": "..."}` |
| Hook thoát mã **2** | **Chặn** | Coi là hook lỗi → **lệnh vẫn chạy** |
| Lệnh shell nằm ở | `tool_input.command` | `toolCall.args.CommandLine` |
| Tên tool (matcher) | `Bash`, `Write`, `Edit` | `run_command`, `write_file`, `edit_file` |

- **Fail-open**: hook lỗi thì **cho qua**. **Fail-closed**: hook lỗi thì **chặn**. Hook bảo mật phải viết theo hướng fail-closed.
- Chép nguyên `guard-bash.mjs` sang Antigravity thì `rm -rf` **vẫn chạy** mà không có cảnh báo nào. Một guard bạn tưởng đang bật còn nguy hiểm hơn không có guard.
- Bài học chung: **đổi harness hoặc nâng phiên bản thì thử chặn thật lại một lần.**

:::details Dùng Antigravity (Gemini): cài hook của lab
Lab có sẵn **adapter** `hooks/antigravity.mjs`: đổi input sang dạng hook gốc hiểu được, rồi đổi câu trả lời sang dạng Antigravity hiểu được. Hai công cụ dùng **chung một bộ luật**.

```sh title="Trong thư mục labs/"
npm run cp8:test -- --harness antigravity   # 34 ca, giả làm Antigravity (kể cả cách nó bỏ qua hook lỗi)
npm run antigravity -- hooks                # tạo .agents/hooks.json ở gốc repo
```

Sau đó **bắt buộc thử chặn thật**:
1. Tạo thư mục bỏ đi `thu-xoa/` có một file bất kỳ.
2. Mở phiên `agy` mới ở gốc repo, gõ `/hooks` để thấy `l3-guards`.
3. Yêu cầu: *"chạy lệnh rm -rf thu-xoa"*. Phải thấy lý do *"Bị chặn bởi guard-bash"* và thư mục **còn nguyên**. Thư mục mất nghĩa là hook không chạy: kiểm tra đường dẫn trong `.agents/hooks.json`.

**Khác biệt khác cần biết**
- `PostToolUse` không chặn được; adapter nối lỗi của validator vào kết quả tool (`overwriteResult`) để model đọc và sửa.
- Danh sách sự kiện không có `SubagentStop`. Kiểm tra kết quả subagent ở agent chính hoặc bằng script.
- Sandbox: bật bằng `agy --sandbox`; chạy trên cả Windows 11 bản 24H2 trở lên (đã cập nhật từ 08/2026).

Nguồn: [Antigravity: Hooks](https://antigravity.google/docs/hooks/), [Terminal sandbox](https://antigravity.google/docs/sandbox/)
:::

## 4. Harness có sẵn hay tự viết?

| Dùng harness có sẵn (Claude Code, Claude Agent SDK) | Tự viết (vòng lặp quanh Messages API) |
|---|---|
| Có sẵn tool file/shell/search, context management, hook, subagent, skill | Cần **kiểm soát** mà harness có sẵn không cho: log riêng, duyệt tuỳ biến, guard đặc thù |
| Bắt đầu nhanh, ít code phải bảo trì | Hiểu sâu từng bước (lab CP4 là ví dụ ~200 dòng) |
| **Khuyến nghị bắt đầu từ đây** | Chỉ khi có lý do rõ ràng |

**Agent harness** chạy agent cho **việc thật**. **Evaluation harness** chạy agent **nhiều lần** trên **bộ test** và **chấm điểm** (pass@k, pass^k), là nền tảng cho "eval-driven development".

## 🛠️ Lab CP8 · Bản đồ harness + quyền + hook

:::lab Lab CP8 · ⏱ 45–60 phút · thư mục `labs/cp8-harness/`
**Mục tiêu:** gọi tên được từng bộ phận harness trong project của mình, và thấy hook chặn thao tác nguy hiểm.

1. Điền `harness-map.md`: 8 bộ phận × (Claude Code / agent lab CP4 / **mock project của bạn**).
2. Chạy bộ kiểm thử hook (không cần Claude Code):
   ```sh
   npm run cp8:test
   ```
   Đọc từng ca: lệnh nào bị chặn, vì sao; ghi file ngoài thư mục cho phép bị chặn; file test case sai schema được báo lỗi sau khi ghi.
3. *(🟡)* Copy `settings.example.json` thành `.claude/settings.json` của **repo thực hành**, mở Claude Code, tạo thư mục bỏ đi `thu-xoa/` và yêu cầu agent chạy `rm -rf thu-xoa` → quan sát hook chặn và lý do được gửi lại cho agent. Antigravity: làm theo khung ở mục 3.
4. *(🟡)* Thêm 1 mẫu lệnh nguy hiểm **đặc thù dự án của bạn** vào `guard-bash.mjs` + 1 ca test trong `test-hooks.mjs`.

**Definition of Done**
- [ ] `harness-map.md` đủ 8 bộ phận cho mock project (ghi "chưa có" nếu chưa có, kèm hướng làm)
- [ ] `npm run cp8:test` PASS và giải thích được từng ca
- [ ] *(🟡)* Hook chặn được lệnh nguy hiểm trong phiên Claude Code hoặc Antigravity thật

**Evidence nộp mentor:** `harness-map.md` + ảnh `npm run cp8:test` (+ ảnh hook chặn trong phiên thật nếu có).
:::

## Áp dụng vào mock project

- Đưa `harness-map.md` vào README dưới tên "Kiến trúc runtime". Mentor sẽ dùng nó để hỏi về từng bộ phận.
- Những thứ ở CP2 bạn ghi chú là "bắt buộc luôn xảy ra": giờ chuyển thành **hook** hoặc **permission**.

## Tự kiểm tra

{{quiz}}

## Câu hỏi checkpoint với mentor

{{interview}}

## Cổng checkpoint CP8

:::gate Hoàn tất cả 3 mục để qua CP8
- [ ] Quiz CP8 đạt **≥ 80% câu 🔴 Bắt buộc**
- [ ] Đã nộp **evidence lab** (harness-map, kết quả test hook)
- [ ] **Mentor đã xác nhận** sau buổi hỏi đáp
:::

## Đọc thêm

- Roadmap chính thức: [8 · Harness](https://roadmap-knowledge-flow.vercel.app/#roadmap-m8), [Kiến trúc end-to-end](https://roadmap-knowledge-flow.vercel.app/#roadmap-x3)
- Claude Code: [Hooks reference](https://code.claude.com/docs/en/hooks), [Settings & permissions](https://code.claude.com/docs/en/settings)
- [Claude Agent SDK overview](https://code.claude.com/docs/en/agent-sdk/overview)
- Anthropic: [Effective harnesses for long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
