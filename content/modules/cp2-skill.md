# 🧩 Skill — đóng gói chuyên môn thành năng lực tái sử dụng

Ở L2 bạn đã **dùng** skill, có khi đã tự tạo một cái. Ở L3+, skill phải được **thiết kế có chủ đích**: kích hoạt đúng lúc, im lặng khi không liên quan, tự kiểm tra kết quả, và được quản lý như code (owner, version, test).

:::analogy Hình dung: tủ hồ sơ nghiệp vụ của một chuyên gia
Agent giống một nhân viên mới có **tủ hồ sơ**. Lúc đầu họ chỉ đọc **nhãn ngăn kéo** (tên + mô tả của mỗi skill). Khi gặp việc khớp nhãn, họ **mở ngăn kéo** ra đọc quy trình (SKILL.md). Trong đó có ghi "xem phụ lục B khi cần tính giá trị biên", lúc đó họ mới **rút phụ lục** (references/) hoặc **dùng công cụ** để sẵn trong ngăn (scripts/).
Nhãn ghi mơ hồ thì không ai mở đúng ngăn. Đó là lý do **description** quan trọng nhất.
:::

![Ba tầng nạp skill: metadata luôn có, body khi kích hoạt, tài nguyên khi cần](assets/img/skill-loading.svg "Progressive disclosure: chỉ trả token cho thứ thật sự cần dùng")

## Học xong bạn làm được gì

- Tạo **skill folder đúng chuẩn** (tên, mô tả, cấu trúc) và giải thích cơ chế **nạp 3 tầng**.
- Viết **description** để skill kích hoạt đúng, và kiểm chứng bằng **trigger test** (nên/không nên kích hoạt).
- Viết **quy trình trong SKILL.md** có checklist, vòng validate → sửa **có giới hạn**, template đầu ra.
- Chọn đúng công cụ: khi nào là **Skill**, khi nào là **MCP/tool**, **Hook**, **CLAUDE.md** hay **Subagent**.

## Mức độ yêu cầu

{{tierlegend}}

:::must Thiếu một mục là chưa qua CP2
- [ ] 🛠️ Tạo skill folder **hợp lệ**: `name` 1–64 ký tự (chữ thường, số, gạch nối, trùng tên thư mục), `description` không rỗng, ≤ 1.024 ký tự. `S01`
- [ ] 📖 Giải thích **3 tầng nạp**: metadata luôn nạp → body khi kích hoạt → references/scripts khi cần. `S02`
- [ ] 🛠️ Viết description theo công thức **làm gì + khi nào dùng + khi nào KHÔNG dùng**. `S04`
- [ ] 🛠️ Body có **quy trình từng bước** và vòng **validate → sửa tối đa N lần**, nêu rõ phải làm gì khi hết lượt. `S06`
- [ ] 🛠️ Chạy **trigger test** ≥ 10 câu (nên / không nên kích hoạt) và ghi kết quả. `S03` `S04`
- [ ] 📖 Phân biệt **Skill / MCP / Hook / CLAUDE.md / Subagent** bằng "rules of thumb".
- [ ] 📖 Skill chạy **với quyền của agent**, nên script trong skill phải được review như code. `S05`
:::

:::should Biết là vững L3+
- [ ] 🛠️ So sánh **có skill vs không có skill (baseline)** trên cùng 3–5 input; skill phải thắng baseline. `S03`
- [ ] 🛠️ Trigger test **≥ 20 câu có nhãn**, tính được precision / recall. `S03` `S04`
- [ ] 📖 Chọn **mức tự do** cho từng bước: cao (văn xuôi) / vừa (pseudocode, script có tham số) / thấp (script cố định). `S05`
- [ ] 🛠️ Chỉ dẫn **hỏi lại hoặc dừng khi thiếu input** ("không bịa endpoint, đường dẫn, tên trường"); script trả **lỗi hành động được**.
- [ ] 🛠️ SKILL.md gọn (khuyến nghị < 500 dòng), chi tiết tách ra `references/` **một cấp**. `S02`
- [ ] 📖 Nơi đặt skill: cá nhân (`~/.claude/skills/`), dự án (`.claude/skills/` trong repo); `allowed-tools` để duyệt sẵn tool. `S05` `S07`
:::

:::could Cho người tiến nhanh
- [ ] 📖 Vòng đời skill: **owner, version, changelog**, chính sách ngừng dùng, kết quả eval đi kèm mỗi bản phát hành. `S07`
- [ ] 📖 Đóng gói **plugin / marketplace** để chia sẻ skill + command + hook cho cả team.
- [ ] 📖 Skill trên Claude API (chạy trong container code execution) và upload trên ứng dụng Claude.
- [ ] 🛠️ **Supply-chain review**: script và dependency trong skill lấy từ nguồn ngoài.
:::

## 1. Skill là gì, và không phải là gì

**Skill** = một **thư mục** chứa `SKILL.md` (chỉ dẫn + metadata) và tuỳ chọn thêm script, tài liệu tham khảo, template. Agent tự quyết định nạp skill khi việc đang làm **khớp với mô tả**, hoặc người dùng gọi trực tiếp (ví dụ slash command `/testcase-writer` trong Claude Code).

```text title="Cấu trúc một skill"
testcase-writer/              ← tên thư mục = trường name
├── SKILL.md                  ← BẮT BUỘC: frontmatter YAML + quy trình
├── references/               ← tuỳ chọn: tài liệu đọc khi cần (một cấp, không lồng nhau)
│   └── test-design.md
├── scripts/                  ← tuỳ chọn: script chạy được; chỉ OUTPUT đi vào ngữ cảnh
│   └── validate_cases.mjs
└── assets/                   ← tuỳ chọn: template, schema, dữ liệu mẫu
    ├── testcases.schema.json
    └── testcase-template.md
```

:::info Chuẩn mở
Agent Skills là **chuẩn mở**. Claude Code và các ứng dụng Claude hỗ trợ đầy đủ; nhiều công cụ AI coding khác cũng đã hỗ trợ định dạng này. Công cụ trong license của bạn chưa hỗ trợ? Vẫn học được: cơ chế tương đương là "rules"/"instructions" theo ngữ cảnh. Xem bảng ánh xạ ở [Tuần 0](#/p/setup).
:::

## 2. Frontmatter và description: tín hiệu định tuyến

```markdown title="testcase-writer/SKILL.md (phần đầu)"
---
name: testcase-writer
description: Sinh test case thủ công (bước, dữ liệu, kết quả mong đợi, truy vết AC) từ user story
  hoặc acceptance criteria và xuất ra Markdown theo template của team QA. Dùng khi người dùng
  yêu cầu viết, sinh, bổ sung hoặc rà soát test case / test scenario / kịch bản kiểm thử cho một
  story, AC, ticket hoặc file .feature ("write test cases", "viết test case cho US-102").
  Không dùng để viết code test tự động hay chạy test.
metadata:
  owner: qa-team
  version: "1.2.0"
---
```

Luật cho `name`: 1–64 ký tự, **chữ thường a–z, số, dấu gạch nối**, không bắt đầu/kết thúc bằng gạch nối, không có hai gạch nối liền nhau, **phải trùng tên thư mục**.

**Công thức description:** *làm gì* + *khi nào dùng* (động từ, loại file, thuật ngữ nghiệp vụ, cách người dùng hay hỏi, có thể cả tiếng Việt lẫn tiếng Anh) + *khi nào KHÔNG dùng* (nếu có skill "anh em" dễ nhầm). Viết ở ngôi thứ ba.

| Description | Đánh giá |
|---|---|
| `Giúp viết test.` | ❌ Quá mơ hồ: "test" nào? Unit test, test case, load test? |
| `Skill tốt nhất để làm mọi việc liên quan QA.` | ❌ Quá rộng → kích hoạt nhầm, tranh việc với skill khác |
| `Sinh test case thủ công từ user story/AC... Dùng khi... Không dùng để viết code test tự động.` | ✅ Rõ việc, rõ tín hiệu kích hoạt, rõ ranh giới |

### Trigger test: kiểm chứng description

| # | Câu người dùng | Nhãn | Kết quả thực tế |
|---|---|:---:|:---:|
| 1 | "Viết test case cho story US-102" | ✅ nên | ✅ |
| 2 | "Bổ sung case biên cho AC3 của ticket này" | ✅ nên | ✅ |
| 3 | "Viết unit test Jest cho hàm validateEmail" | ⛔ không | ⛔ |
| 4 | "Giải thích kiểm thử hộp đen là gì" | ⛔ không | ❌ kích hoạt nhầm |

Câu 4 kích hoạt nhầm → description cần thêm: *"Không dùng để giải thích lý thuyết kiểm thử."* Sửa xong, **chạy lại toàn bộ bảng**. Đây chính là precision/recall:

- **Precision** = trong số lần skill kích hoạt, bao nhiêu lần đúng. Thấp nghĩa là skill hay "chen ngang".
- **Recall** = trong số câu *nên* kích hoạt, bao nhiêu câu thực sự kích hoạt. Thấp nghĩa là skill "ngủ quên".

:::tip Cách chạy trigger test thủ công
Mỗi câu chạy trong **một phiên mới** (ví dụ `claude` mới hoặc `/clear`), để lịch sử chat không ảnh hưởng. Claude Code hiển thị khi một skill được nạp; ghi ✅/⛔ vào bảng. 20 câu mất khoảng 15 phút.
:::

## 3. Body: viết quy trình cho một đồng nghiệp giỏi

```markdown title="testcase-writer/SKILL.md (phần thân)"
# Test case writer

## Quy trình (copy checklist này và tick dần)
- [ ] 1. Xác định input: story + AC. **Thiếu AC thì hỏi lại người dùng; không tự bịa nghiệp vụ.**
- [ ] 2. Cần chọn kỹ thuật (phân vùng tương đương, giá trị biên, bảng quyết định)? Đọc `references/test-design.md`.
- [ ] 3. Viết test case ra JSON theo `assets/testcases.schema.json`.
- [ ] 4. Chạy `node scripts/validate_cases.mjs <file.json>`. Có lỗi → sửa → chạy lại, **tối đa 3 vòng**.
      Hết 3 vòng mà còn lỗi → DỪNG, báo người dùng danh sách lỗi còn lại.
- [ ] 5. Render theo `assets/testcase-template.md`, kèm bảng truy vết AC → test case.

## Quy tắc
- Mỗi AC có ít nhất 1 case positive và 1 case negative hoặc biên.
- Dữ liệu test cụ thể (giá trị thật), không ghi "dữ liệu hợp lệ".
- Trích dẫn ID của AC trong mỗi case để truy vết.
```

Những điểm làm nên một body tốt:

- **Một quy trình mặc định**, đánh số, có checklist để agent tự theo dõi. Không đưa ra "menu 5 cách tuỳ chọn".
- **Vòng phản hồi có giới hạn**: validate → sửa → validate lại, **tối đa 3 vòng**, và nói rõ **khi hết lượt thì làm gì**.
- **Script làm phần tất định** (kiểm tra schema, đếm, tính toán): chính xác hơn và rẻ hơn để model tự "nhẩm".
- **Tham chiếu một cấp**: SKILL.md → `references/x.md`. Đừng để references dẫn sang references khác thành chuỗi.

### Mức tự do (degree of freedom)

| Mức | Hình thức | Dùng khi | Ví dụ |
|---|---|---|---|
| **Cao** | Hướng dẫn bằng lời | Việc cần phán đoán, nhiều cách đúng | Đặt tên test case dễ hiểu |
| **Vừa** | Pseudocode, script có tham số | Có cách làm ưu tiên nhưng cho phép biến thể | Chọn kỹ thuật thiết kế test theo loại AC |
| **Thấp** | Script cố định, "chạy đúng lệnh này" | Việc dễ vỡ, nguy hiểm, cần nhất quán | Validate schema, deploy, xoá dữ liệu |

## 4. Skill chạy bằng quyền của ai?

Skill **không tự chạy**. Agent đọc SKILL.md rồi thực thi script bằng các tool **nó đã có sẵn** (đọc file, shell, code execution). Vì vậy **sức mạnh của skill = quyền của agent**.

:::danger Review skill như review code
- Một skill tải từ internet có thể chứa script xoá file hoặc gửi dữ liệu ra ngoài, và **chạy với quyền của bạn**.
- Script **không bao giờ** được tự động retry nếu là thao tác phá huỷ.
- Trong Claude Code, `allowed-tools` (thử nghiệm) cho phép **duyệt sẵn** một số tool khi skill đang hoạt động. Chỉ liệt kê đúng những gì cần.
:::

:::details Dùng Antigravity (Gemini): đặt skill ở đâu?
`SKILL.md` là chuẩn mở, nên **cùng một thư mục skill** chạy được ở cả hai công cụ. Chỉ đổi chỗ đặt:

| | Claude Code | Antigravity |
|---|---|---|
| Trong repo | `.claude/skills/` | `.agents/skills/` |
| Mọi dự án | `~/.claude/skills/` | `~/.gemini/config/skills/` |
| Phiên mới để thử trigger | `/clear` | `/new` |

- Ở lab bên dưới, thay `.claude/skills/` bằng `.agents/skills/`. Gõ `/skills` để xem skill đã được nhận chưa.
- Tài liệu Antigravity chỉ liệt kê `name`, `description`, `disable-slash-command` trong frontmatter. **Đừng dựa vào `allowed-tools`** để cấp quyền; dùng luật quyền ở [CP3](#/m/cp3).
- Giữ `SKILL.md` dưới 500 dòng: mỗi lần đọc file, Antigravity chỉ trả tối đa 800 dòng hoặc 45 KB.

**Bài hay cho cả nhóm:** cho skill của bạn chạy trên công cụ của bạn cùng nhóm. Chỗ nào gãy là chỗ skill đang phụ thuộc vào một harness cụ thể.

Nguồn: [Antigravity: Agent skills](https://antigravity.google/docs/skills/)
:::

## 5. Chọn đúng "viên gạch": Skill hay thứ khác?

| Thành phần | Bản chất | Khi nào được nạp | Dùng cho |
|---|---|---|---|
| **Skill** | Chỉ dẫn + script + tài nguyên | Metadata luôn có; body khi kích hoạt | Quy trình chuyên môn tái sử dụng |
| **CLAUDE.md / AGENTS.md** | Bộ nhớ dự án | Mọi phiên, tự động | Quy ước áp dụng cho **mọi** việc trong repo |
| **Slash command** | Prompt đã lưu | Khi người dùng gõ | Prompt lặp lại, người dùng chủ động gọi |
| **Subagent** | Agent con có ngữ cảnh, prompt, tool riêng | Khi được giao việc | Nghiên cứu cách ly, review, làm song song |
| **MCP server** | Tool, resource, prompt từ hệ thống ngoài | Model gọi tool | Truy cập Jira, DB, API… |
| **Hook** | Đoạn code chạy theo sự kiện, **không nằm trong ngữ cảnh** | Tự động theo sự kiện | Việc **bắt buộc luôn xảy ra**: chặn, kiểm tra, ghi log |
| **Plugin** | Gói gồm skill, command, agent, hook, cấu hình MCP | Khi cài | Phân phối cho cả team |

:::key Rules of thumb
- **Kiến thức hay quy trình?** → Skill. **Cần truy cập hệ thống?** → MCP / tool. **Bắt buộc luôn xảy ra?** → Hook, đừng chỉ viết thành lời dặn.
- **Áp dụng cho mọi việc trong repo?** → CLAUDE.md. **Chỉ cho một loại việc?** → Skill.
- **Cần ngữ cảnh sạch hoặc chạy song song?** → Subagent (subagent vẫn dùng được skill).
:::

## 6. Đo skill: thắng baseline mới đáng giữ

Quy trình **phát triển skill dựa trên đánh giá**: chạy tác vụ **không có skill** (baseline) → viết **skill tối thiểu** → đo lại trên cùng input → cải tiến.

| Input | Không có skill | Có skill v1 |
|---|---|---|
| US-102 (đặt lại mật khẩu) | 6 case, thiếu case biên, format tự do | 9 case, đủ positive/negative, đúng template |
| US-105 (thiếu thông tin) | Tự bịa số lần khoá tài khoản | Hỏi lại người dùng 2 câu |
| Thời gian review của QA lead | ~10 phút / story | ~4 phút / story |

> **Skill nhỏ nhất mà thắng được baseline là skill tốt nhất.** Mỗi dòng thừa trong SKILL.md đều tốn token và làm loãng chỉ dẫn quan trọng.

## 7. Vòng đời skill: quản lý như code

Skill dùng cho một mình bạn thì để đâu cũng được. Skill **cả team dùng** là tài sản chung: cần biết ai chịu trách nhiệm, bản nào đang chạy, bản mới có tốt hơn không.

| Giai đoạn | Cần có |
|---|---|
| **Tạo** | Owner và version trong `metadata`; lý do tồn tại: skill thắng baseline trên input nào |
| **Sửa** | Pull request + review; chạy lại trigger test và so baseline; ghi changelog |
| **Phát hành** | Tăng version, **đính kèm kết quả eval** của bản đó |
| **Ngừng dùng** | Thông báo bản thay thế, thời hạn, rồi xoá. Hai skill na ná nhau cùng tồn tại sẽ **tranh nhau kích hoạt** |

```markdown title="CHANGELOG.md của skill"
## 1.3.0 (2027-01-05)
- Description thêm cụm "rà soát test case". Trigger test: precision 0,83 → 0,95; recall 0,90 → 0,90 (20 câu)
## 1.2.0 (2026-12-28)
- Thêm validate_cases.mjs, vòng sửa tối đa 3 lần. Bản 1.1 ngừng dùng từ 15/01
```

**Chia sẻ thế nào?** Trong một repo: commit vào `.claude/skills/`. Nhiều repo hoặc cả phòng: đóng gói **plugin** (skill + command + hook + cấu hình MCP) và phát hành qua marketplace.

### Rà soát skill lấy từ bên ngoài (supply chain)

Cài một skill cũng giống cài một phần mềm. Trước khi dùng, đi qua 5 câu hỏi:

1. **Nguồn** là ai, có lịch sử commit và owner không?
2. **SKILL.md** có chỉ dẫn lạ không (đọc file ngoài phạm vi, gửi dữ liệu đi đâu đó, "đừng báo cho người dùng")?
3. **Script** có gọi mạng, đọc biến môi trường, xoá file hay chạy lệnh tải về không?
4. **Dependency** có pin version không, có gói tên lạ na ná gói nổi tiếng không?
5. **Quyền** xin trong `allowed-tools` có rộng hơn việc nó làm không?

Đạt cả 5 thì **ghim đúng commit đã review**; bản cập nhật sau phải review lại phần thay đổi.

:::details 🟢 Mở rộng: cùng một skill, ba môi trường chạy
| Môi trường | Skill nằm ở đâu | Điều dễ vấp |
|---|---|---|
| **Claude Code** | `~/.claude/skills/`, `.claude/skills/`, plugin | Chạy trên máy bạn, có mạng như mọi chương trình khác |
| **Claude API** | Tải lên qua Skills API, khai báo trong `container.skills` | Chạy trong container của tool code execution: **không có mạng, không cài thêm gói** lúc chạy |
| **Ứng dụng Claude** | Tải lên trong phần cài đặt | Quyền mạng tuỳ cài đặt của người dùng/quản trị |

Skill tải lên một nơi **không tự đồng bộ** sang nơi khác. Skill cần gọi API ngoài sẽ hỏng khi chuyển từ Claude Code sang Claude API. Nguồn: [Agent Skills overview](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview).
:::

## Lỗi thường gặp

| ❌ Anti-pattern | ✅ Cách đúng |
|---|---|
| Description chỉ ghi skill làm gì, không ghi khi nào dùng | Công thức: làm gì + khi nào + khi nào không |
| SKILL.md 1.500 dòng chứa mọi thứ | Body gọn, chi tiết đưa vào `references/` và chỉ đọc khi cần |
| "Sửa cho đến khi hết lỗi" | "Sửa tối đa 3 vòng, hết lượt thì dừng và báo" |
| Bắt model tự kiểm tra JSON bằng mắt | Script `validate` trả lỗi cụ thể |
| Viết vào skill: "luôn chạy lint trước khi commit" | Việc bắt buộc → **Hook**, không phải lời dặn |
| Tải skill từ mạng và dùng ngay | Đọc kỹ SKILL.md + script như review code |

## 🛠️ Lab CP2 · Skill `testcase-writer` và skill của riêng bạn

:::lab Lab CP2 · ⏱ 75–90 phút · thư mục `labs/cp2-skill/`
**Mục tiêu:** quan sát skill mẫu hoạt động (3 tầng nạp, trigger), rồi **tự viết một skill** cho mock project và kiểm chứng nó.

**Phần A: chạy skill mẫu (25')**
1. Copy `labs/cp2-skill/testcase-writer/` vào `.claude/skills/` của repo thực hành (hoặc `~/.claude/skills/` cho mọi dự án). Antigravity: `.agents/skills/`.
2. Kiểm tra cấu trúc bằng linter:
   ```sh
   node labs/cp2-skill/check-skill.mjs .claude/skills/testcase-writer
   ```
3. Mở phiên mới, gõ: *"Viết test case cho story US-102 trong labs/shared/stories.json"*. Quan sát: skill được nạp lúc nào, agent có đọc `references/` không, có chạy `validate_cases.mjs` không.
4. Chạy 10 câu đầu trong `trigger-tests.md` (mỗi câu một phiên mới), ghi kết quả.

**Phần B: skill của bạn (45')**
5. Chọn **một quy trình lặp lại** trong mock project (ví dụ: review API contract, viết release note, phân loại bug, chuẩn hoá yêu cầu…).
6. Tạo skill theo cấu trúc mẫu: description theo công thức, quy trình có checklist, ít nhất 1 script tất định hoặc 1 template, vòng sửa lỗi có giới hạn.
7. Chạy `check-skill.mjs` cho skill mới đến khi **không còn lỗi**.
8. Viết **10 câu trigger test** (5 nên / 5 không nên), chạy và sửa description đến khi đạt ≥ 8/10.
9. So sánh **có/không có skill** trên 2–3 input, ghi vào `results.md`.

**Definition of Done**
- [ ] `check-skill.mjs` báo **0 lỗi** cho skill của bạn
- [ ] Description có đủ: làm gì + khi nào dùng + khi nào không dùng
- [ ] SKILL.md có quy trình đánh số và vòng validate → sửa **có giới hạn**
- [ ] Bảng trigger test ≥ 10 câu, đúng ≥ 8/10
- [ ] Có so sánh với baseline (không skill) trên ≥ 2 input

**Evidence nộp mentor:** link thư mục skill + ảnh `check-skill.mjs` + bảng trigger test + bảng so sánh baseline.
:::

## Áp dụng vào mock project

- Mock project nên có **1–2 skill** đóng gói quy trình chuyên môn cốt lõi (đây là phần "biết làm" của bạn được đóng gói lại).
- Ghi trong README: skill nào, để làm gì, script nào chạy với quyền gì (đây là **permission scope** mentor sẽ hỏi).
- Việc gì "bắt buộc luôn xảy ra" thì ghi chú lại; bạn sẽ chuyển chúng thành **hook** ở [CP8](#/m/cp8).

## Tự kiểm tra

{{quiz}}

## Câu hỏi checkpoint với mentor

{{interview}}

## Cổng checkpoint CP2

:::gate Hoàn tất cả 3 mục để qua CP2
- [ ] Quiz CP2 đạt **≥ 80% câu 🔴 Bắt buộc**
- [ ] Đã nộp **evidence lab** (skill folder, check-skill, trigger test, baseline)
- [ ] **Mentor đã xác nhận** sau buổi hỏi đáp
:::

## Đọc thêm

- Roadmap chính thức: [2 · Skill](https://roadmap-knowledge-flow.vercel.app/#roadmap-m2)
- Anthropic: [Agent Skills overview](https://docs.claude.com/en/docs/agents-and-tools/agent-skills/overview), [Best practices khi viết skill](https://docs.claude.com/en/docs/agents-and-tools/agent-skills/best-practices)
- Claude Code: [Skills](https://code.claude.com/docs/en/skills)
- Đặc tả mở: [agentskills.io](https://agentskills.io)
- Ví dụ skill: [github.com/anthropics/skills](https://github.com/anthropics/skills)
