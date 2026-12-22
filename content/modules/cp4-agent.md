# 🤖 Agent — vòng lặp tự chủ có giới hạn

Ở L2c bạn **chạy** agent như một "worker": giao việc rồi chờ kết quả. Ở L3+, bạn phải hiểu **bên trong vòng lặp**: khi nào nó dừng, vì sao nó lặp mãi, làm sao biết nó **thật sự** xong, và đặt **phanh** ở đâu.

:::analogy Hình dung: thực tập sinh làm việc qua đêm
Bạn giao cho thực tập sinh: "sửa bug CI, sáng mai báo cáo". Một thực tập sinh **đáng tin** sẽ: ghi lại đã làm gì vào sổ (progress file), không chạy lệnh nguy hiểm khi chưa hỏi (permissions), làm tối đa N lần thử rồi dừng (giới hạn), **chạy test để chứng minh** đã sửa xong chứ không chỉ nói "xong rồi" (completion gate), và nếu bế tắc thì để lại ghi chú "em kẹt ở bước 4 vì…" (kết quả dở + trạng thái rõ).
Agent tốt cũng vậy. Nhưng **những phanh đó phải nằm trong code**, không nằm trong lời dặn.
:::

![Thanh trượt tự chủ: từ một lần gọi, workflow, đến agent](assets/img/autonomy-dial.svg "Càng sang phải càng linh hoạt, nhưng cũng càng khó đoán, tốn kém và khó kiểm thử. Chọn mức tối thiểu đủ dùng.")

## Học xong bạn làm được gì

- Giải thích và lập trình được **vòng lặp agent** xử lý đúng **mọi stop reason**.
- Đặt **giới hạn cứng** (số vòng, lặp vô ích, thời gian, ngân sách) và **completion gate** chống "xong ảo".
- Lưu **trạng thái ngoài ngữ cảnh** để phiên mới tiếp tục được; quản lý ngữ cảnh như một **ngân sách**.
- Dùng **guardrail tất định** (quyền, hook, duyệt thủ công), **subagent** để cách ly việc nặng, và **trace** để phân loại lỗi.

## Mức độ yêu cầu

{{tierlegend}}

:::must Thiếu một mục là chưa qua CP4
- [ ] 📖 Agent = **model + system prompt + tools + loop controller + permissions + state**; khác workflow ở chỗ **model tự chọn bước tiếp theo**. `A01` `A04`
- [ ] 🛠️ Vòng lặp có **giới hạn cứng trong code**: số vòng tối đa, phát hiện **lặp vô ích** (cùng tool + cùng tham số ≥ 3 lần), thời gian tối đa. Khi dừng thì trả **kết quả dở + trạng thái rõ**. `A01`
- [ ] 📖 Xử lý từng **stop reason**: `tool_use`, `end_turn` (→ completion gate), `max_tokens` (**không** coi là thành công), `refusal` (dừng, báo người, **không** tự diễn đạt lại để lách). `A01`
- [ ] 🛠️ **Completion gate**: "xong" phải được kiểm chứng bằng test/bằng chứng từ tool; "không kiểm chứng được" là kết quả hợp lệ.
- [ ] 🛠️ **Trạng thái ngoài ngữ cảnh**: progress file / TODO + git commit làm checkpoint; phiên mới **tiếp tục được**. `A02` `A05`
- [ ] 📖 **Guardrail tất định**: quyền allow/ask/deny + **người duyệt** cho hành động không đảo ngược hoặc ra bên ngoài. `A06`
- [ ] 🛠️ Đọc được **trace** của một lần chạy: model call, tool call, stop reason, guard nào đã kích hoạt. `A08`
:::

:::should Biết là vững L3+
- [ ] 📖 **Context engineering**: ngữ cảnh là ngân sách hữu hạn; nạp đúng lúc (giữ path/ID), compaction, dọn kết quả tool cũ, ghi chú có cấu trúc. `A05`
- [ ] 🛠️ **Hook**: PreToolUse chặn lệnh nguy hiểm; Stop hook chỉ cho kết thúc khi test pass. `A06`
- [ ] 🛠️ **Subagent**: định nghĩa trong `.claude/agents/*.md` (name, description, tools, model), giao việc nặng ngữ cảnh, nhận **bản tóm tắt**. `A07`
- [ ] 📖 **Eval agent**: task, trial, grader (code / model / người); **pass@k** khác **pass^k**; capability vs regression. `A03`
- [ ] 🛠️ Chạy agent **nhiều lần trên nhiều task**, chấm bằng code, báo cáo pass@k và pass^k. `A03`
- [ ] 📖 **Phân loại lỗi agent**: lặp/không tiến triển, bịa tool/tham số, bịa sự thật, chọn sai tool, xong sớm, bị từ chối quyền, hết ngân sách, injection. `A08`
- [ ] 📖 **Retry theo tầng**: API (tối đa 3) / tool (tối đa 2, chỉ thao tác idempotent) / task (tối đa 1, đổi kế hoạch); **không chồng retry** giữa các tầng.
- [ ] 📖 **Tool belt tối thiểu**, mặc định chỉ đọc; tách **plan mode** khỏi chế độ thực thi cho việc rủi ro. `A04`
:::

:::could Cho người tiến nhanh
- [ ] 🛠️ Bộ phát hiện **dao động** (A → B → A → B) và **ngân sách token/chi phí**.
- [ ] 📖 Xử lý `pause_turn` (server tool chạy lâu) và `stop_sequence`.
- [ ] 🛠️ Chạy agent của lab với **Claude API thật** (backend `claude`), so sánh trace với FakeModel.
- [ ] 📖 Khi nào tự viết vòng lặp, khi nào dùng framework (Claude Agent SDK, tool runner của SDK).
:::

## 1. Agent hay workflow? Chọn mức tự chủ tối thiểu

| | **Workflow** | **Agent** |
|---|---|---|
| Ai quyết định bước tiếp theo | **Code** (luồng định sẵn) | **Model** (tự chọn tool, tự quyết khi nào dừng) |
| Phù hợp khi | Các bước biết trước, cần ổn định, dễ kiểm thử | Việc mở, không biết trước cần mấy bước (debug, điều tra) |
| Rủi ro | Cứng nhắc với tình huống lạ | Lặp, lan man, tốn kém, "xong ảo" |

:::key Nguyên tắc của architect
**Bắt đầu với vòng lặp đơn giản nhất; chỉ thêm tự chủ ở chỗ đo được là có ích.** Luồng điều khiển, giới hạn và an toàn nằm trong **harness**; model chỉ **đề xuất**.
:::

## 2. Bên trong vòng lặp agent

![Vòng lặp agent: gọi model, xử lý stop reason, thực thi tool, kiểm tra giới hạn, completion gate](assets/img/agent-loop.svg "Thu thập ngữ cảnh → hành động → kiểm chứng; mọi nhánh đều có lối ra")

```js title="Vòng lặp có giới hạn (rút gọn từ labs/cp4-agent/agent.mjs)"
const LIMITS = { MAX_TURNS: 25, REPEAT_LIMIT: 3, MAX_TOOL_RETRIES: 2, DEADLINE_MS: 15 * 60_000 };

for (let turn = 1; ; turn++) {
  if (turn > LIMITS.MAX_TURNS) return stop('max_turns', partialResult());          // phanh 1: số vòng
  if (Date.now() > deadline)   return stop('timeout', partialResult());            // phanh 2: thời gian

  const res = await model.create({ system, tools, messages });
  trace.log({ type: 'model_call', turn, stop_reason: res.stop_reason, usage: res.usage });
  messages.push({ role: 'assistant', content: res.content });                       // giữ NGUYÊN content

  switch (res.stop_reason) {
    case 'tool_use': {
      const results = [];
      for (const call of res.content.filter(b => b.type === 'tool_use')) {
        if (repeats.bump(call) > LIMITS.REPEAT_LIMIT) return stop('no_progress', partialResult()); // phanh 3
        results.push(await runToolSafely(call));        // validate + quyền + is_error khi lỗi
      }
      messages.push({ role: 'user', content: results }); // tất cả tool_result trong MỘT message
      break;
    }
    case 'end_turn': {
      const gate = await completionGate();               // chạy test / validator, không tin lời model
      if (gate.ok) return done(gate.evidence);
      if (++gateFails > 1) return stop('unverified', partialResult(gate.errors));
      messages.push({ role: 'user', content: 'Chưa đạt: ' + gate.errors.join('; ') + '. Hãy sửa.' });
      break;
    }
    case 'max_tokens': return stop('truncated', partialResult());  // KHÔNG parse JSON dở dang
    case 'refusal':    return stop('refused', escalateToHuman());  // KHÔNG tự diễn đạt lại để lách
    default:           return stop('unexpected:' + res.stop_reason, partialResult());
  }
}
```

| `stop_reason` | Nghĩa | Xử lý đúng |
|---|---|---|
| `tool_use` | Model muốn gọi tool | Validate tham số → kiểm quyền → thực thi (song song nếu độc lập) → trả `tool_result` |
| `end_turn` | Model **cho rằng** đã xong | Chạy **completion gate** (test, rubric); chưa đạt thì phản hồi lại trong giới hạn |
| `max_tokens` | Output bị cắt | **Không phải thành công.** Tiếp tục hoặc tăng giới hạn; không parse JSON dở |
| `pause_turn` | Lượt dài của server tool bị tạm dừng | Gửi lại response để model tiếp tục |
| `refusal` | Model từ chối | Dừng, ghi log, chuyển người xử lý |
| `stop_sequence` | Gặp chuỗi dừng tự định nghĩa | Xử lý theo thiết kế |

## 3. Phanh: giới hạn, phát hiện lặp, completion gate

| Giới hạn | Giá trị khởi điểm | Chống lại |
|---|---|---|
| `MAX_TURNS` | 25 | Lan man vô tận |
| `REPEAT_LIMIT` | 3 lần cùng tool + cùng tham số | Lặp không tiến triển |
| `MAX_TOOL_RETRIES` | 2 (chỉ thao tác idempotent) | Retry chồng retry |
| `DEADLINE` | 15 phút | Treo |
| Ngân sách token / chi phí | Theo dự án | Hoá đơn bất ngờ |

*Đây là con số tập luyện để bắt đầu; tinh chỉnh bằng dữ liệu eval của từng hệ thống.*

:::example "Xong ảo" và completion gate
Agent trả lời: *"Tôi đã viết xong 12 test case và tất cả đều hợp lệ."* Nhưng file **chưa hề được ghi**.
Completion gate chạy `validate(out/US-102.json)` → *file không tồn tại* → phản hồi lại cho agent → agent ghi file → validator pass → **mới** được báo xong, kèm bằng chứng: đường dẫn file + output validator.
Quy tắc: mọi khẳng định "đã xong / đã đúng" phải **trích bằng chứng** (đường dẫn, output lệnh, nguồn). **"Tôi không kiểm chứng được"** là một kết quả hợp lệ, tốt hơn nhiều so với một lời khẳng định sai.
:::

## 4. Trạng thái và ngữ cảnh: đừng bắt model "nhớ"

Cửa sổ ngữ cảnh là **ngân sách hữu hạn**. Mỗi file đọc, mỗi kết quả tool đều tiêu tốn ngân sách và làm loãng sự chú ý.

- **Nạp đúng lúc** (just-in-time): giữ **đường dẫn và ID**, chỉ đọc nội dung khi cần.
- **Ghi chú có cấu trúc**: `progress.md` / TODO list ghi lại mục tiêu, việc đã xong, việc tiếp theo, quyết định quan trọng.
- **Git commit làm checkpoint**: mỗi bước xong là một commit, hỏng thì quay lại được.
- **Compaction**: khi gần đầy, tóm tắt lịch sử, **nhắc lại mục tiêu** sau khi tóm tắt; dọn các kết quả tool cũ không còn cần.
- **Subagent** đọc 200 MB log và chỉ trả về **30 dòng tóm tắt**: ngữ cảnh chính luôn sạch.

```markdown title="progress.md: phiên mới đọc file này là tiếp tục được"
# Mục tiêu
Sinh test case cho 10 story của sprint 12 → out/*.json, validator pass 100%.

# Đã xong
- [x] US-101..US-104: pass (commit a1b2c3)
- [x] US-105: thiếu thông tin → ghi câu hỏi vào out/US-105.questions.md

# Đang làm / tiếp theo
- [ ] US-106: validator báo thiếu case biên cho AC3
- [ ] US-107..US-110

# Quyết định
- Không tự đoán số lần khoá tài khoản; hỏi PO (xem US-105.questions.md)
```

### Bộ nhớ ngắn hạn và dài hạn

| | **Trong ngữ cảnh** | **Trạng thái của việc đang làm** | **Bộ nhớ dài hạn** |
|---|---|---|---|
| Sống bao lâu | Tới khi compact hoặc hết phiên | Tới khi xong việc | Qua nhiều việc, nhiều tuần |
| Ví dụ | File vừa đọc, kết quả tool | `progress.md`, git commit | `CLAUDE.md`, thư mục memory, bảng dữ liệu |
| Lưu gì | Thứ cần cho bước này | Đã xong gì, tiếp theo là gì | **Sự thật bền vững**: quy ước, quyết định, sở thích |

Ba quy tắc cho bộ nhớ dài hạn: **ghi ít** (chỉ điều phiên sau thật sự cần), **ghi nguồn và ngày** để biết lúc nào lỗi thời, và **không ghi secret hay nội dung không tin cậy**. Một câu injection lọt vào bộ nhớ sẽ tác động lên **mọi phiên sau đó**.

## 5. Tool belt, quyền và hook

**Tool belt tối thiểu:** agent điều tra lỗi CI chỉ cần **đọc repo**, một shell **giới hạn vào lệnh chạy test**, và một tool **comment Jira**. Không cần quyền push, không cần quyền xoá.

**Permission mode** (ví dụ trong Claude Code): mặc định hỏi trước khi sửa/chạy lệnh; *accept edits* tự sửa file nhưng vẫn hỏi lệnh shell; **plan mode** chỉ đọc và lập kế hoạch, dùng cho việc rủi ro trước khi cho thực thi.

**Hook** = code **luôn chạy** tại các sự kiện, bất kể model quyết định gì: `PreToolUse`, `PostToolUse`, `UserPromptSubmit`, `Stop`, `SubagentStop`, `PreCompact`, `SessionStart`…

:::cols
**PreToolUse**: chặn trước khi chạy
- Chặn `rm -rf`, `git push --force`, `kubectl delete` ngoài namespace QA
- Chặn ghi file ngoài thư mục cho phép
+++
**Stop**: chặn "xong ảo"
- Chỉ cho agent kết thúc khi `npm test` pass
- Nếu chưa pass → trả lý do, agent tiếp tục (có giới hạn)
:::

Chi tiết cấu hình hook nằm ở [CP8 · Harness](#/m/cp8). Ở CP4, cần nắm: **việc bắt buộc luôn xảy ra → hook/quyền; việc cần phán đoán → prompt.** Hành động **không đảo ngược** hoặc **ra bên ngoài** (gửi mail, merge, deploy, xoá) → **người duyệt**.

## 6. Subagent: giao việc nặng ngữ cảnh

```markdown title=".claude/agents/story-analyst.md"
---
name: story-analyst
description: Phân tích một user story và trả về danh sách AC, rủi ro, câu hỏi mở. Dùng khi cần
  đọc story/tài liệu dài mà không muốn làm đầy ngữ cảnh chính.
tools: Read, Grep, Glob
model: sonnet
---
Bạn là BA cẩn thận. Chỉ đọc, không sửa file.
Trả về ĐÚNG định dạng:
## AC
- AC1: ...
## Rủi ro
- ...
## Câu hỏi mở
- ...
Không bịa chi tiết không có trong tài liệu.
```

- Subagent chạy trong **ngữ cảnh mới**, chỉ với **tool được cho phép**, và trả về **bản tóm tắt** (không phải toàn bộ transcript).
- Mô tả hẹp, tool tối thiểu, **định dạng đầu ra rõ ràng**. Agent chính phải **kiểm tra** kết quả subagent trả về.
- Giữ độ sâu giao việc **nông** (1–2 tầng); chỉ chạy song song những việc **độc lập**. Phần này học kỹ ở [CP5](#/m/cp5).

:::details Dùng Antigravity (Gemini): khai báo subagent
Cùng ý tưởng, khác thư mục và tên tool:

```markdown title=".agents/agents/story-analyst.md"
---
name: story-analyst
description: Phân tích một user story và trả về danh sách AC, rủi ro, câu hỏi mở. Dùng khi cần
  đọc story/tài liệu dài mà không muốn làm đầy ngữ cảnh chính.
tools:
  - read_file
mainAgent: false
model: flash
---
(phần chỉ dẫn giữ nguyên như ví dụ trên)
```

- **Gõ đúng tên tool** (`read_file`, `write_file`, `edit_file`, `run_command`). Tài liệu ghi nhận lỗi: sai tên tool có thể làm subagent **treo**.
- `model` nhận `inherit`, `flash` hoặc `pro`, không phải `sonnet`.
- Antigravity cho lồng tới 10 tầng. Đó là trần kỹ thuật, không phải khuyến nghị: vẫn giữ 1–2 tầng.
- Theo dõi subagent đang chạy bằng `/agents`.

Nguồn: [Antigravity: Custom subagents](https://antigravity.google/docs/subagents/)
:::

## 7. Đánh giá và quan sát agent

**pass@k** = thành công **ít nhất 1 lần** trong k lần thử. **pass^k** = thành công **cả k lần**.

| Agent | Tỉ lệ thành công mỗi lần | pass@3 | pass^3 |
|---|:---:|:---:|:---:|
| A | 70% | 97,3% | 34,3% |
| B | 90% | 99,9% | 72,9% |

pass@k phù hợp khi có người chọn kết quả tốt nhất (ví dụ sinh 3 phương án). Với agent chạy tự động cho người dùng, **pass^k** mới phản ánh độ tin cậy: người dùng gặp **mọi** lần chạy, không chỉ lần tốt nhất.

### Năm từ cần dùng đúng khi nói về eval

| Từ | Nghĩa | Trong lab |
|---|---|---|
| **Task** | Một đề bài có tiêu chí đạt rõ ràng | Một story |
| **Trial** | Một lần chạy của task | Một lần `runAgent()` |
| **Transcript** | Toàn bộ diễn biến của một trial | File `traces/eval/*.jsonl` |
| **Outcome** | Trạng thái cuối trong môi trường, **không phải lời model nói** | File `US-xxx.testcases.json` |
| **Grader** | Thứ chấm outcome hoặc transcript | Hàm `grade()` |

**Chọn grader nào?** Đi từ trên xuống, dùng loại đầu tiên chấm được:

| Grader | Mạnh | Yếu | Ví dụ |
|---|---|---|---|
| **Code** | Rẻ, nhanh, lần nào cũng như nhau | Không chấm được phần cần cảm nhận | Schema, test pass, đủ AC |
| **Model** (LLM-as-judge) | Chấm được văn phong, độ đầy đủ | Dao động, có thể thiên vị; phải **đối chiếu với người** định kỳ | "Case này có trùng ý với case khác không?" |
| **Người** | Chuẩn nhất | Chậm, đắt | QA lead chấm 10 mẫu mỗi tuần |

**Capability eval và regression eval** hỏi hai câu khác nhau. *Capability*: "agent làm được việc khó này chưa?", bắt đầu với tỉ lệ đạt thấp và là đích để cải tiến. *Regression*: "agent còn làm được việc cũ không?", phải **gần 100%** và chạy mỗi lần đổi prompt, tool hay model. Task capability đạt ổn định thì chuyển sang bộ regression.

**Trace** = nhật ký có cấu trúc cho mỗi lần chạy:

```json title="traces/run-…jsonl (mỗi dòng một sự kiện)"
{"run":"r-7f3a","turn":1,"type":"model_call","model":"fake","stop_reason":"tool_use","in_tokens":812,"out_tokens":64}
{"run":"r-7f3a","turn":1,"type":"tool_call","tool":"get_story","args":{"story_id":"US-102"},"ms":3,"ok":true}
{"run":"r-7f3a","turn":4,"type":"guard","guard":"repeat_limit","detail":"get_story({\"story_id\":\"US-102\"}) x4"}
{"run":"r-7f3a","type":"stop","status":"no_progress","turns":4}
```

| Lớp lỗi (failure taxonomy) | Dấu hiệu trong trace | Guard tương ứng |
|---|---|---|
| Lặp / không tiến triển | Cùng tool + tham số nhiều lần | `REPEAT_LIMIT`, dao động A→B→A |
| Bịa tool / tham số | Tool không tồn tại, schema sai | Strict schema, `is_error` |
| Bịa sự thật | Khẳng định không có bằng chứng | Completion gate, bắt trích nguồn |
| Xong sớm | `end_turn` nhưng gate fail | Completion gate |
| Bị từ chối quyền | Lời gọi bị deny | Permissions, hook (đây là guard **hoạt động đúng**) |
| Hết ngân sách | Chạm `MAX_TURNS` / token / thời gian | Giới hạn cứng + kết quả dở |
| Injection | Lệnh lạ trong dữ liệu đọc vào | Tách dữ liệu, quyền tối thiểu, duyệt |

:::tip Thói quen của người làm agent giỏi
**Đọc transcript hằng tuần**, và biến **mỗi lớp lỗi gặp phải thành một ca eval** (regression). Ví dụ thực tế: 12% lần chạy chạm `MAX_TURNS`, trace cho thấy agent đọc đi đọc lại một file. Sửa **response của tool** cho gọn và rõ thì lỗi biến mất.
:::

## 8. Tự viết vòng lặp hay dùng framework?

| Lựa chọn | Bạn viết | Hợp khi |
|---|---|---|
| **Tự viết vòng lặp** (như lab này) | Toàn bộ `for` + `switch (stop_reason)` | Cần kiểm soát từng bước: duyệt, log, guard riêng; hoặc để **học** |
| **Tool runner của SDK** | Chỉ các hàm tool | Tool của riêng bạn, vòng lặp tiêu chuẩn, không muốn viết lại phần gọi–trả |
| **Claude Agent SDK** | Prompt + cấu hình | Muốn có sẵn tool đọc/ghi file, shell, quyền, hook, subagent như Claude Code |

Mặc định cho mock project: dùng harness có sẵn (Claude Code hoặc Agent SDK), chỉ tự viết khi nêu được **điều nó không cho bạn làm**. Dù chọn cách nào, bạn vẫn phải trả lời được: giới hạn nằm ở đâu, ai kiểm chứng "xong", trace ở đâu. Xem thêm [CP8](#/m/cp8).

## Lỗi thường gặp

| ❌ Anti-pattern | ✅ Cách đúng |
|---|---|
| `while (true)` chờ model nói "xong" | Giới hạn cứng + completion gate |
| Coi `max_tokens` là xong, parse JSON dở | Coi là chưa xong; tiếp tục hoặc tăng giới hạn |
| Bị `refusal` thì tự diễn đạt lại để "lách" | Dừng, ghi log, chuyển người |
| Nhồi mọi file vào ngữ cảnh "cho chắc" | Nạp đúng lúc, subagent tóm tắt |
| Dựa vào model "nhớ" phiên trước | progress file + git commit |
| Retry ở cả 3 tầng → 3×3×2 = 18 lần gọi | Retry theo tầng, không chồng |
| Cho agent toàn quyền để "đỡ phải duyệt" | Quyền tối thiểu, duyệt hành động không đảo ngược |

## 🛠️ Lab CP4 · Mổ xẻ một vòng lặp agent

:::lab Lab CP4 · ⏱ 90–120 phút · thư mục `labs/cp4-agent/`
**Mục tiêu:** thấy tận mắt từng loại lỗi agent và guard tương ứng, **không tốn tiền API** (dùng FakeModel mô phỏng model thật), rồi áp dụng vào mock project.

**Phần A: chạy các kịch bản (40')**
1. `cd labs` rồi chạy kịch bản chuẩn:
   ```sh
   npm run cp4 -- --scenario happy --story US-102
   ```
   Mở file trace mới nhất trong `cp4-agent/traces/` và đọc từng dòng.
2. Lần lượt chạy các kịch bản lỗi: `loop`, `lazy`, `bad-args`, `hallucinated-tool`, `truncated`, `refusal`. Hoặc chạy hết một lần: `npm run cp4:all`.
3. Điền `failure-log.md`: mỗi kịch bản → **trạng thái kết thúc**, **guard nào bắt**, **lớp lỗi** (failure taxonomy), dòng trace làm bằng chứng.

**Phần B: tự thêm một guard (25')** *(🟡 Nên làm)*
4. Mở `guards.mjs`, hoàn thiện hàm `detectOscillation` (A → B → A → B) theo chú thích `TODO`.
5. Chạy `npm run cp4 -- --scenario oscillate`: trạng thái kết thúc phải là `oscillation`.

**Phần C: áp dụng vào mock project (30')**
6. Thêm `progress.md` theo mẫu ở mục 4 vào mock project, giao agent (Claude Code hoặc tool của bạn) một việc nhiều bước, **đóng phiên giữa chừng**, mở phiên mới và yêu cầu "đọc progress.md và tiếp tục".
7. *(🟡)* Tạo 1 subagent trong `.claude/agents/` (Antigravity: `.agents/agents/`) cho một việc nặng ngữ cảnh của project, với tools tối thiểu và định dạng đầu ra rõ.
8. *(🟢)* Có API key: `npm run cp4 -- --backend claude --story US-102`, so sánh trace với FakeModel.

**Phần D: đo độ tin cậy (20')** *(🟡 Nên làm)*
9. Chạy eval: hai phiên bản agent giả lập, 5 story, mỗi story 5 lần:
   ```sh
   npm run cp4:eval
   ```
   So sánh cột pass@5 và pass^5 của v1. Vì sao pass@5 đẹp mà người dùng vẫn than phiền?
10. Mở transcript của **lớp lỗi nhiều nhất**, rồi viết 1 câu: sẽ sửa gì trong prompt, tool hay harness.
11. Chạy lại với `--seed 7`, rồi `--k 10`: con số nào dao động nhiều? Bạn cần bao nhiêu task và trial mới dám kết luận v2 tốt hơn?
12. Dùng eval làm cổng phát hành: `npm run cp4:eval -- --profile v1 --min-pass-all 0.6` (không đạt thì thoát mã 1, gắn được vào CI). Điền `eval-report.md`.

**Definition of Done**
- [ ] Đã chạy đủ 7 kịch bản; `failure-log.md` ghi đúng guard + lớp lỗi cho từng kịch bản
- [ ] Chỉ ra được trong `agent.mjs` nơi xử lý từng `stop_reason` và từng giới hạn
- [ ] Mock project có `progress.md`; đã thử **tiếp tục từ phiên mới** thành công
- [ ] Giải thích được vì sao kịch bản `lazy` không được tính là thành công
- [ ] *(🟡)* `eval-report.md` có pass@k, pass^k, lớp lỗi nhiều nhất và quyết định phát hành hay không

**Evidence nộp mentor:** `failure-log.md` + 1 file trace + ảnh phiên mới tiếp tục từ `progress.md` (+ file subagent, `eval-report.md` nếu có).
:::

## Áp dụng vào mock project

- Vẽ **vòng lặp** của project: tool nào, giới hạn nào, completion gate kiểm tra cái gì.
- Có **progress file** và commit theo từng bước; có ít nhất một hành động cần **người duyệt**.
- Lưu lại **2–3 trace** thật (transcript Claude Code hoặc log của bạn) để demo: một lần thành công, một lần guard kích hoạt.

## Tự kiểm tra

{{quiz}}

## Câu hỏi checkpoint với mentor

{{interview}}

## Cổng checkpoint CP4

:::gate Hoàn tất cả 3 mục để qua CP4
- [ ] Quiz CP4 đạt **≥ 80% câu 🔴 Bắt buộc**
- [ ] Đã nộp **evidence lab** (failure-log, trace, tiếp tục từ progress file)
- [ ] **Mentor đã xác nhận** sau buổi hỏi đáp
:::

## Đọc thêm

- Roadmap chính thức: [4 · Agent](https://roadmap-knowledge-flow.vercel.app/#roadmap-m4)
- Anthropic: [Building effective agents](https://www.anthropic.com/engineering/building-effective-agents), [Effective context engineering for AI agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents), [Demystifying evals for AI agents](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)
- Claude Code: [Subagents](https://code.claude.com/docs/en/sub-agents), [Hooks](https://code.claude.com/docs/en/hooks)
- Messages API: [Xử lý stop reason](https://docs.claude.com/en/api/handling-stop-reasons)
