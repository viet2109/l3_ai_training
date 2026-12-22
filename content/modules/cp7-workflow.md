# 🔀 Workflow — luồng định sẵn, có cổng kiểm tra, dùng được thật

Bạn đã biết agent linh hoạt nhưng khó đoán. Phần lớn quy trình nghiệp vụ thật (phân loại ticket, sinh test, viết release note) có **đường đi biết trước**. Với chúng, **workflow** (code điều khiển luồng, model làm từng bước) **rẻ hơn, nhanh hơn, dễ kiểm thử và dễ vận hành hơn** agent. Đây là nửa còn lại của mốc tối thiểu L3+.

:::analogy Hình dung: dây chuyền đóng gói có trạm QC
Mỗi trạm làm **một việc**, và giữa các trạm có **cổng QC**: hộp méo bị gạt ra ngay ở trạm đó (fail fast) chứ không đi tiếp tới cuối dây chuyền. Hàng không rõ loại thì chuyển sang **bàn kiểm tra thủ công** (escalate). Hàng hỏng nhiều lần được đưa vào **thùng riêng** để xem xét (dead-letter queue). Và luôn có **nút dừng khẩn cấp** (kill switch).
:::

![Workflow có cổng kiểm tra: gate, routing theo độ tin cậy, nhánh người duyệt, dead-letter queue](assets/img/workflow-gates.svg "Mỗi bước validate input/output; không chắc thì chuyển người; lỗi quá giới hạn thì vào dead-letter queue")

## Học xong bạn làm được gì

- Xây workflow **chaining/routing** có **gate check bằng code**, **ngưỡng tin cậy** và **nhánh escalate**.
- Áp dụng **giới hạn ở cấp luồng**: không có chu trình vô hạn, timeout cả lần chạy, retry từng bước, **dead-letter queue**.
- Biến demo thành **giải pháp dùng được**: yêu cầu phi chức năng, quan sát, **kill switch**, **pin version model**, rollback, owner.

## Mức độ yêu cầu

{{tierlegend}}

:::must Thiếu một mục là chưa qua CP7
- [ ] 📖 **Ưu tiên workflow khi đường đi đã biết**; giải thích được khác biệt workflow và agent bằng ví dụ của mình. `W01`
- [ ] 🛠️ Luồng **chaining/routing** có **gate check bằng code** giữa các bước; output trung gian sai thì **fail fast**. `W01`
- [ ] 🛠️ Bộ phân loại (routing) có **ngưỡng tin cậy** và **nhánh dự phòng / chuyển người**. `W01`
- [ ] 🛠️ Luồng **không có chu trình**, hoặc mọi vòng lặp đều có **bộ đếm**; có **timeout** cho cả lần chạy.
- [ ] 📖 Retry **theo từng bước** (chỉ lỗi tạm thời, tối đa 3, backoff + jitter); item vượt giới hạn → **dead-letter queue**.
- [ ] 🛠️ Có **kill switch** (tắt bước AI, chuyển sang xử lý thủ công) và **pin version model** trong cấu hình. `W03`
- [ ] 📖 Yêu cầu phi chức năng tối thiểu: **độ trễ, chi phí/việc, tính sẵn sàng, nơi lưu dữ liệu**. `W03`
:::

:::should Biết là vững L3+
- [ ] 🛠️ Một nhánh **song song** hoặc **evaluator** trong workflow, đo **chất lượng so với chi phí**. `W02`
- [ ] 📖 Chiến lược gộp kết quả (fan-in): **merge, rank, vote, judge**. `W02`
- [ ] 🛠️ **Quan sát**: log phiên bản prompt, model ID, tool call, token, kết quả; **báo cáo chi phí mỗi việc**. `W03` `W04`
- [ ] 📖 **Runbook** (sự cố thường gặp → cách xử lý), **rollback**, **owner**. `W03`
- [ ] 📖 **Prompt caching** cho phần prompt lặp lại giữa các lần gọi. `W01`
- [ ] 📖 **Secret** nằm trong biến môi trường/kho bí mật, không nằm trong code hay log. `W04`
:::

:::could Cho người tiến nhanh
- [ ] 📖 **Cảnh báo drift**: chất lượng giảm dần theo thời gian (dữ liệu đổi, model đổi).
- [ ] 📖 Lấy mẫu output cho người review định kỳ + **vòng phản hồi từ người dùng**.
- [ ] 📖 Checklist **production readiness review** đầy đủ: eval suite, SLO, monitoring, runbook, kill switch, security review.
- [ ] 📖 Chạy lại cả lần chạy (replay) phải **thủ công và idempotent**.
:::

## 1. Vì sao workflow trước, agent sau?

| | Workflow | Agent |
|---|---|---|
| Ai chọn bước tiếp theo | Code | Model |
| Chi phí, độ trễ | Dự đoán được | Biến động |
| Kiểm thử | Từng bước, như phần mềm thường | Cần nhiều lần thử, pass^k |
| Vận hành (on-call) | Biết lỗi ở bước nào | Phải đọc trace dài |

:::key Góc nhìn architect
**Đường đi đã biết thì ưu tiên workflow dễ đoán hơn agent.** Độ tin cậy, chi phí và khả năng vận hành cũng là **tính năng của sản phẩm**.
:::

## 2. Gate check: fail fast giữa các bước

```js title="Mỗi bước: validate input → làm → validate output (rút gọn từ labs/cp7-workflow/workflow.mjs)"
const steps = [
  { name: 'gate_story',  run: checkStoryQuality },   // đủ "Là… tôi muốn… để…"? có AC? nghi injection?
  { name: 'route',       run: routeStory },          // api | ui | bug, kèm confidence → chọn nhánh
  { name: 'generate',    run: generateCases },       // gọi model theo prompt của nhánh
  { name: 'gate_output', run: validateCases },       // schema + mỗi AC có positive & negative
];

for (const step of steps) {
  const r = await withRetry(() => step.run(ctx, deps), { max: 3, onlyTransient: true }); // retry TỪNG BƯỚC
  if (r.status === 'reject')   return toHumanQueue(ctx, step.name, r.reason);     // escalate
  if (r.status === 'error')    return toDeadLetter(ctx, step.name, r.error);      // hết lượt → DLQ
  ctx = r.ctx;                                                                     // chỉ đi tiếp khi hợp lệ
}
```

- **Fail fast**: story mơ hồ bị chặn **ngay ở cổng đầu**, không tốn tiền sinh 20 test case vô nghĩa.
- **Luồng không có chu trình**: nếu cần vòng (ví dụ evaluator), vòng đó có **bộ đếm** riêng.
- **Timeout cả lần chạy**: mọi bước cộng lại không vượt quá thời gian quy định.

## 3. Routing với ngưỡng tin cậy

```json title="Output của bộ phân loại"
{ "route": "api", "confidence": 0.62, "reason": "Có nhắc endpoint nhưng cũng mô tả màn hình" }
```

| Confidence | Hành động |
|---|---|
| ≥ 0,80 | Đi nhánh chuyên biệt tương ứng |
| 0,50 – 0,80 | Nhánh **chung** (generic) + gắn nhãn "cần review" |
| < 0,50 hoặc nghi injection | **Chuyển người** (human queue), không đoán |

Bộ phân loại có thể là **model nhỏ/rẻ** hoặc **luật đơn giản** (từ khoá, regex). Đo xem cách nào đủ tốt trước khi dùng model lớn cho việc phân loại.

## 4. Nhánh song song và evaluator trong workflow

- **Sectioning**: các phần **khác nhau** chạy song song (test chức năng + review bảo mật), sau đó **merge**.
- **Voting**: **cùng một việc** chạy nhiều lần, rồi **vote**; dùng cho quyết định quan trọng như mức độ nghiêm trọng.
- **Fan-in**: *merge* (gộp), *rank* (xếp hạng chọn tốt nhất), *vote* (đa số), *judge* (một evaluator chấm và chọn).
- Luôn **đếm chi phí**: nhánh song song có đáng không? Đo như [CP5](#/m/cp5), giới hạn vòng như [CP6](#/m/cp6).

## 5. Từ demo đến "dùng được thật"

| Hạng mục | Câu hỏi | Mock project (local) cần có |
|---|---|---|
| **Độ trễ** | Người dùng chờ được bao lâu? | Thời gian trung bình / tối đa mỗi việc |
| **Chi phí** | Mỗi việc tốn bao nhiêu token / tiền? | Bảng chi phí mỗi việc (ước lượng hoặc đo) |
| **Sẵn sàng** | Model/API lỗi thì sao? | Retry + fallback + kill switch |
| **Dữ liệu** | Dữ liệu được gửi đi đâu? | Chỉ dữ liệu giả lập/được phép; ghi rõ trong README |
| **Quan sát** | Biết được chuyện gì đã xảy ra không? | Log/trace: prompt version, model ID, token, kết quả |
| **Kill switch** | Tắt AI ngay được không? | Cờ cấu hình `AI_ENABLED=false` → chuyển xử lý thủ công |
| **Pin model** | Model đổi thì kết quả có đổi không? | Model ID cố định trong cấu hình, đổi qua review + eval |
| **Rollback** | Bản mới tệ hơn thì quay lại thế nào? | Prompt/config có version trong git |
| **Owner + runbook** | Ai chịu trách nhiệm, xử lý sự cố ra sao? | Mục "Vận hành" trong README |

```markdown title="README.md: mục Vận hành (mẫu ngắn)"
## Vận hành
- Owner: <tên bạn> · Model: claude-opus-5-5 (pin trong config.json) · Prompt: prompts/*.v3.md
- Kill switch: đặt AI_ENABLED=false → mọi story vào hàng chờ thủ công (out/human-queue.jsonl)
- Sự cố thường gặp:
  | Triệu chứng | Nguyên nhân | Xử lý |
  | Nhiều story vào DLQ | API quá tải (529) | Chờ, chạy lại thủ công các item trong DLQ |
  | Tỉ lệ "cần review" tăng | Story mới khác loại | Thêm nhánh routing / cập nhật prompt + eval |
- Rollback: git revert commit prompt/config, chạy lại eval trước khi dùng
```

### SLO: con số để biết "ổn" hay "không ổn"

**SLO** (service level objective) = mục tiêu đo được cho một chỉ số. Không có SLO thì báo cáo chi phí chỉ là một dãy số. Mock project cần 2–3 SLO là đủ:

| Chỉ số | Cách tính | SLO mẫu |
|---|---|---|
| **Chi phí / việc xong** | **Tổng tiền, kể cả việc hỏng** ÷ số việc xong | ≤ $0,05 |
| **Độ trễ p95** | 95% số việc nhanh hơn mức này | ≤ 12 giây |
| **Tỉ lệ tự xử lý xong** | Việc xong ÷ tổng số việc | ≥ 60% |

Dùng **p95** thay cho trung bình, vì trung bình che mất nhóm người dùng phải chờ lâu nhất.

## 6. Vận hành lâu dài: secret, drift, phản hồi

**Secret.** Key nằm trong biến môi trường hoặc kho bí mật, **không** trong code, prompt, log hay trace.

- `.env` có trong `.gitignore`, kèm `.env.example` chỉ ghi **tên** biến.
- Mỗi môi trường một key riêng, quyền tối thiểu, đặt hạn mức chi tiêu.
- Lỡ commit key: **thu hồi key trước**, dọn lịch sử git sau. Xoá dòng đó trong commit mới là chưa đủ.

**Drift** = chất lượng giảm dần dù **không ai sửa gì**. Nguồn thường gặp: loại input đổi, tài liệu tham chiếu cũ đi, nền tảng thay đổi. Phát hiện bằng ba tín hiệu rẻ tiền:

| Tín hiệu | Báo động khi |
|---|---|
| Tỉ lệ vào human queue / DLQ | Tăng rõ so với trung bình 2 tuần trước |
| Tỉ lệ output qua gate ngay lần đầu | Giảm |
| Bộ eval cố định chạy lại hằng tuần | Tụt dưới ngưỡng phát hành |

**Vòng phản hồi.** Lấy mẫu 5–10 output mỗi tuần cho người chấm (kể cả output "đạt"), và cho người dùng một cách báo sai thật nhanh: 👍/👎 kèm một dòng lý do. Mỗi ca sai **thành một ca eval**; nếu không, phản hồi chỉ là lời than phiền.

:::details 🟢 Mở rộng: production readiness review (mẫu 1 trang)
| Hạng mục | Câu hỏi chốt | Bằng chứng |
|---|---|---|
| Eval suite | Bộ eval nào chặn phát hành? Ngưỡng bao nhiêu? | Kết quả lần chạy gần nhất |
| SLO | Đạt chi phí, độ trễ, tỉ lệ xong chưa? | `npm run cp7:cost` |
| Monitoring | Ai nhận cảnh báo, trong bao lâu? | Danh sách tín hiệu + ngưỡng |
| Runbook | Người khác xử lý được sự cố khi bạn nghỉ không? | Mục "Vận hành" |
| Kill switch + rollback | Đã **thử** chưa, mất mấy phút? | Ảnh lần thử |
| Phiên bản | Model và prompt có pin không? | `config.json` |
| Bảo mật | Threat model, test injection, secret | [CP3](#/m/cp3), [CP1](#/m/cp1) |

**Replay:** chạy lại item trong DLQ là việc **thủ công** và phải **idempotent**: chạy hai lần không tạo hai ticket, không gửi hai email.
:::

## Lỗi thường gặp

| ❌ Anti-pattern | ✅ Cách đúng |
|---|---|
| Dùng agent tự do cho quy trình 4 bước cố định | Workflow chaining với gate |
| Chỉ kiểm tra kết quả ở bước cuối | Gate ở **mọi** bước, fail fast |
| Phân loại không chắc vẫn đi tiếp | Ngưỡng tin cậy + nhánh chuyển người |
| Item lỗi bị retry vô hạn, kẹt cả hàng đợi | Tối đa 3 lần → dead-letter queue |
| Model "latest" tự đổi version | Pin model ID, đổi qua eval |
| Không có cách tắt khẩn cấp | Kill switch + đường xử lý thủ công |

## 🛠️ Lab CP7 · Dây chuyền TestGen

:::lab Lab CP7 · ⏱ 75–90 phút · thư mục `labs/cp7-workflow/`
**Mục tiêu:** chạy một workflow hoàn chỉnh trên 10 story, quan sát gate, routing, human queue, dead-letter queue, kill switch; rồi dựng workflow cho mock project.

**Phần A: chạy và quan sát (30')**
1. Chạy toàn bộ:
   ```sh
   npm run cp7
   ```
   Xem bảng tổng kết: story nào **xong**, story nào vào **human queue** (vì sao), story nào vào **DLQ**, chi phí mỗi story.
2. Mở `cp7-workflow/out/`: `report.md`, `human-queue.jsonl`, `dead-letter.jsonl`, `runs.jsonl`.
3. Bật kill switch: `npm run cp7 -- --kill-switch` → mọi story vào human queue, **không** gọi model.
4. Gây lỗi tạm thời: `npm run cp7 -- --flaky 0.5` → quan sát retry từng bước và item rơi vào DLQ khi hết lượt.

**Phần B: mock project (50')**
5. Vẽ workflow của project (giấy, draw.io hoặc mermaid trong README): các bước, **gate** giữa các bước, **nhánh chuyển người**.
6. Cài đặt tối thiểu: **2 gate** bằng code, **1 nhánh escalate**, **kill switch** bằng biến môi trường, **model ID pin** trong config.
7. Viết mục **"Vận hành"** trong README theo mẫu ở mục 5.

**Phần C: song song hay evaluator? (15')** *(🟡 Nên làm)*
8. Chạy `npm run cp7:compare`: cùng 5 story, 3 kiểu workflow (**single**, **sectioning**, **evaluator**). Đọc cột *Qua gate*, *Chi phí/story ĐẠT*, *Độ trễ*.
9. Chạy lại với model "giỏi hơn": `npm run cp7:compare -- --miss-single 0.05`. Kiểu nào không còn đáng tiền? Vì sao?
10. Điền `workflow-choice.md` cho mock project: chọn kiểu nào, đánh đổi gì, **đo bằng gì** để đổi quyết định.

**Phần D: báo cáo chi phí (10')** *(🟡 Nên làm)*
11. Chạy `npm run cp7` rồi `npm run cp7:cost`. Bao nhiêu % tiền đi vào story **không** xong? So với SLO trong `config.json`.
12. Lập bảng tương tự cho mock project (≥ 5 việc): token, chi phí, thời gian, kết quả. Đặt 2 SLO vào mục "Vận hành".

**Definition of Done**
- [ ] Giải thích được vì sao mỗi story trong lab kết thúc ở trạng thái đó (done / human / DLQ)
- [ ] Workflow của project có ≥ 2 gate bằng code + 1 nhánh escalate
- [ ] Kill switch hoạt động (demo được) + model ID được pin
- [ ] README có mục "Vận hành": owner, kill switch, sự cố thường gặp, rollback
- [ ] *(🟡)* `workflow-choice.md` có số đo chất lượng so với chi phí và điều kiện đổi quyết định
- [ ] *(🟡)* Có bảng chi phí mỗi việc của project (tính cả việc hỏng) + 2 SLO

**Evidence nộp mentor:** sơ đồ workflow + ảnh chạy có gate chặn + ảnh kill switch + link mục "Vận hành" (+ `workflow-choice.md`, bảng chi phí nếu có).
:::

## Áp dụng vào mock project

- Đây là phần biến mock project từ "demo chạy được" thành "**giải pháp dùng được**", đúng tinh thần L3a.
- Trong demo cuối, chuẩn bị sẵn **một input xấu** để cho thấy gate chặn và chuyển người: rất thuyết phục.
- Ghi chi phí/thời gian mỗi việc; mentor thường hỏi "dùng thật mỗi ngày thì tốn bao nhiêu?".

## Tự kiểm tra

{{quiz}}

## Câu hỏi checkpoint với mentor

{{interview}}

## Cổng checkpoint CP7

:::gate Hoàn tất cả 3 mục để qua CP7
- [ ] Quiz CP7 đạt **≥ 80% câu 🔴 Bắt buộc**
- [ ] Đã nộp **evidence lab** (sơ đồ, gate, kill switch, mục Vận hành)
- [ ] **Mentor đã xác nhận** sau buổi hỏi đáp
:::

## Đọc thêm

- Roadmap chính thức: [7 · Workflow](https://roadmap-knowledge-flow.vercel.app/#roadmap-m7), [Evaluation gateway standard](https://roadmap-knowledge-flow.vercel.app/#roadmap-x1)
- Anthropic: [Building effective agents: phần Workflows](https://www.anthropic.com/engineering/building-effective-agents), [Prompt caching](https://docs.claude.com/en/docs/build-with-claude/prompt-caching)
- Google SRE Book: [Service Level Objectives](https://sre.google/sre-book/service-level-objectives/), [Handling Overload](https://sre.google/sre-book/handling-overload/), [Addressing Cascading Failures](https://sre.google/sre-book/addressing-cascading-failures/)
