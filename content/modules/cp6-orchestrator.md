# 🎼 Orchestrator — điều phối có ngân sách và có kiểm định

Multi-agent cho bạn **nhiều đôi tay**. Orchestrator là **người quản lý**: chọn pattern phù hợp, chia việc, đặt ngân sách, xử lý khi một worker hỏng, chấm điểm kết quả và tổng hợp. Đây là phần **trọng tâm** của mốc L3+ (CP6–CP7).

:::analogy Hình dung: tổng đài 115 và trưởng kíp trực
**Routing** = tổng đài viên nghe cuộc gọi và **phân loại**: tai nạn giao thông → đội ngoại khoa, đột quỵ → đội thần kinh. Đường đi biết trước.
**Orchestrator-workers** = trưởng kíp trực nhận một ca phức tạp, **tự lên kế hoạch**: ai chụp phim, ai xét nghiệm, ai hội chẩn. Sau đó **tổng hợp** kết quả để ra quyết định.
**Evaluator-optimizer** = bác sĩ trẻ viết bệnh án, bác sĩ trưởng **chấm theo tiêu chí** và trả lại để sửa, **tối đa vài lần**. Hết thời gian thì dùng bản tốt nhất hiện có kèm ghi chú.
:::

![Các pattern điều phối: chaining, routing, parallelization, orchestrator-workers, evaluator-optimizer](assets/img/workflow-patterns.svg "Năm pattern trong “Building Effective Agents”. Bắt đầu từ pattern đơn giản nhất đủ dùng.")

## Học xong bạn làm được gì

- Phân biệt **5 pattern** và chọn pattern cho mock project, **có văn bản giải thích**.
- Đặt **ngân sách** (thời gian, số bước, token/chi phí, fan-out) và **chính sách retry** theo loại lỗi; hết ngân sách thì trả **best-so-far**.
- Xây vòng **evaluator-optimizer** với **rubric**, **ngưỡng**, **tối đa 3 vòng**, dừng khi không cải thiện.
- Chứng minh hệ thống **xuống cấp có kiểm soát** khi một worker hỏng (failure injection).

## Mức độ yêu cầu

{{tierlegend}}

:::must Thiếu một mục là chưa qua CP6
- [ ] 📖 Phân biệt **prompt chaining, routing, parallelization (sectioning/voting), orchestrator-workers, evaluator-optimizer**, mỗi pattern nêu được khi nào dùng. `O01`
- [ ] 🛠️ Chọn **routing hay orchestrator-workers** cho mock project, có **văn bản giải thích** (vì sao không chọn cái đơn giản hơn). `O01`
- [ ] 📖 Phân loại lỗi **tạm thời** (429, 529, 5xx, timeout) và **vĩnh viễn** (400, 401/403, 404); backoff + jitter, tôn trọng `retry-after`. `O02`
- [ ] 🛠️ Đặt **ngân sách cho cả lần chạy** (thời gian, số bước, token/chi phí, fan-out); hết ngân sách thì trả **best-so-far + trạng thái**. `O02`
- [ ] 🛠️ Vòng **evaluator-optimizer**: rubric + ngưỡng đạt + **tối đa 3 vòng**, dừng khi không cải thiện, **giữ bản tốt nhất**. `O03`
- [ ] 📖 Bước tổng hợp **chỉ dùng khẳng định có trong output của worker** (truy được worker + bằng chứng).
:::

:::should Biết là vững L3+
- [ ] 📖 **Circuit breaker** 3 trạng thái: closed → open (ngừng gọi) → half-open (thử lại 1 lần). `O02`
- [ ] 🛠️ **Failure injection**: cho một worker timeout và chứng minh fallback/escalation đúng.
- [ ] 📖 **Evaluator độc lập**: khác prompt, khác ngữ cảnh hoặc khác model so với generator. `O03`
- [ ] 📖 **Retry budget** mỗi lần chạy (ví dụ ≤ 10–20% số lời gọi thêm); mỗi đường gọi có **một chủ retry**; thao tác không idempotent cần **idempotency key**.
- [ ] 📖 **Rubric có trọng số** và ngưỡng chấp nhận được định nghĩa trước khi chạy. `O03`
- [ ] 🛠️ So sánh orchestrator với **phương án đơn giản hơn** trên cùng eval set, trong cùng ngân sách.
:::

:::could Cho người tiến nhanh
- [ ] 📖 **Back-pressure** và giới hạn đồng thời; orchestrator **không được tự sinh ra chính nó**.
- [ ] 📖 **Voting** (chạy nhiều lần rồi lấy đa số) để tăng độ tin cậy với tác vụ phân loại.
- [ ] 📖 Kết quả độ tin cậy thấp được **gắn nhãn**, không bị "nâng cấp" thành kết luận chắc chắn.
- [ ] 📖 "Orchestrator là một **hệ phân tán**": thiết kế cho lỗi cục bộ và khả năng quan sát trước, sự thông minh sau.
:::

## 1. Năm pattern và cách chọn

| Pattern | Cách chạy | Dùng khi | Ví dụ trong TestGen |
|---|---|---|---|
| **Prompt chaining** | Chuỗi bước cố định, có **cổng kiểm tra** giữa các bước | Việc tách được thành các bước biết trước | Story → AC → test case → render |
| **Routing** | Phân loại input → đưa vào **nhánh chuyên biệt** | Input có nhiều loại khác nhau rõ rệt | Story API / UI / báo lỗi → prompt riêng cho từng loại |
| **Parallelization** | *Sectioning*: chia phần độc lập chạy song song. *Voting*: cùng một việc chạy nhiều lần, lấy đa số | Phần việc độc lập; hoặc cần độ tin cậy cao hơn | Sinh case positive / negative / security song song |
| **Orchestrator-workers** | Lead **tự lên kế hoạch** chia việc (không biết trước), giao worker, rồi tổng hợp | Không biết trước cần những phần việc nào | Epic 15 story: lead quyết định story nào cần phân tích sâu |
| **Evaluator-optimizer** | Generator tạo → evaluator chấm theo rubric → sửa, **có giới hạn vòng** | Có tiêu chí chất lượng rõ, sửa lặp có ích | Reviewer chấm bộ test case, trả lại để bổ sung |

:::key Nguyên tắc chọn pattern
**Đơn giản trước:** một lần gọi → workflow (chaining/routing) → agent → multi-agent/orchestrator. **Chỉ leo lên khi eval chứng minh** bậc trên tốt hơn đáng kể.
- Các bước **biết trước** → chaining/routing (workflow). **Không biết trước** → orchestrator-workers.
- "**Multi-agent là đôi tay; orchestrator là người quản lý.**"
:::

```markdown title="pattern-choice.md: mẫu văn bản giải thích (mentor sẽ hỏi)"
## Pattern đã chọn: Routing + evaluator-optimizer
- Input có 3 loại story khác hẳn nhau (API / UI / bug) → routing sang 3 prompt chuyên biệt.
- Không chọn orchestrator-workers vì các bước xử lý đã BIẾT TRƯỚC; lead lập kế hoạch động
  chỉ thêm chi phí và rủi ro.
- Thêm evaluator-optimizer (tối đa 3 vòng) vì đo trên 10 story: 1 vòng review tăng độ phủ AC
  từ 71% lên 90%; vòng 3 hầu như không tăng thêm.
- Điều kiện đổi quyết định: nếu input trở thành epic lớn, không biết trước số phần việc.
```

## 2. Ngân sách và retry: thiết kế cho lỗi cục bộ

> "Orchestrator là một **hệ phân tán**: thiết kế cho **lỗi cục bộ, back-pressure và khả năng quan sát** trước, sự thông minh sau." (roadmap, góc nhìn architect)

**Ngân sách cho cả lần chạy** (dùng chung mọi worker): token, chi phí, thời gian, số bước, fan-out. Hết ngân sách → **dừng có kiểm soát**, trả **best-so-far + trạng thái**, không phải một lỗi khó hiểu.

| Loại lỗi | Retry? | Cách làm |
|---|---|---|
| **Tạm thời** (429, 529, 5xx, timeout) | Có, giới hạn | Backoff + jitter, tôn trọng `retry-after`; hết lượt → model dự phòng / xếp hàng / báo người |
| **Output sai** (sai schema, JSON cụt) | 1–2 lần, **đổi input** | Re-prompt kèm lỗi cụ thể, rồi fail rõ ràng |
| **Lỗi nghiệp vụ** của tool (not found, conflict) | Không retry mù | `is_error` + lý do; agent lập lại kế hoạch trong giới hạn |
| **Vĩnh viễn / bảo mật** (400, 401, 403, refusal) | **Không bao giờ** | Dừng, log, báo người |
| **Tác dụng phụ không idempotent** (thanh toán, deploy, gửi tin) | Chỉ khi có **idempotency key** | Kiểm tra trạng thái trước khi retry; không chắc thì báo người |

```js title="Backoff + jitter (rút gọn)"
const delay = Math.min(30_000, 1000 * 2 ** attempt) * (0.5 + Math.random() / 2); // 1s, 2s, 4s… ± ngẫu nhiên
const wait = retryAfterHeader ? Number(retryAfterHeader) * 1000 : delay;          // server bảo đợi bao lâu thì đợi đúng bấy nhiêu
```

**Jitter** (ngẫu nhiên hoá thời gian chờ) tránh việc 100 worker cùng retry vào đúng một thời điểm rồi lại cùng quá tải.

### Retry budget và giới hạn độ sâu

Giới hạn "mỗi lời gọi tối đa 3 lần" vẫn chưa đủ: 5 worker × 3 tầng cùng retry có thể nhân số lời gọi lên nhiều lần đúng lúc hệ thống đang quá tải. Hai phanh dùng chung cho cả lần chạy:

```js title="Ngân sách dùng chung + chặn tự sinh"
const budget = { calls: 100, retries: 15 };                  // retry ≤ ~15% số lời gọi dự kiến
function spendRetry() {
  if (budget.retries-- <= 0) throw new Stop('retry_budget_exhausted'); // trả best-so-far + trạng thái
}
function delegate(task, { depth }) {
  if (depth >= 2) throw new Stop('max_depth');               // orchestrator → worker, không sâu hơn
  if (task.role === 'orchestrator') throw new Stop('no_self_spawn'); // không tự sinh ra chính nó
  return runWorker(task, { depth: depth + 1 });
}
```

- **Một chủ retry cho mỗi đường gọi**: SDK đã tự retry thì worker không retry thêm. Chọn một tầng, ghi rõ trong README.
- **Back-pressure**: hàng đợi đầy hoặc gặp nhiều 429 thì **giảm số worker chạy đồng thời**, đừng nhận thêm việc.
- **Tự sinh**: orchestrator được phép tạo orchestrator khác thì một lỗi lập kế hoạch nhỏ thành bùng nổ chi phí. Chặn bằng code, không chặn bằng lời dặn.

### Circuit breaker

![Circuit breaker: closed, open, half-open](assets/img/circuit-breaker.svg "Worker hỏng liên tục → mở mạch, ngừng gọi; sau một lúc thử lại 1 lần (half-open)")

- **Closed**: gọi bình thường, đếm lỗi liên tiếp.
- **Open**: lỗi vượt ngưỡng (ví dụ 3 lần) → **ngừng gọi** worker đó, dùng fallback ngay (không phí thời gian chờ timeout).
- **Half-open**: sau thời gian nghỉ, cho **1 lời gọi thử**; thành công → closed, thất bại → open lại.

## 3. Evaluator-optimizer: chấm theo rubric, có giới hạn

```json title="rubric.json: định nghĩa TRƯỚC khi chạy"
{
  "threshold": 0.85,
  "max_rounds": 3,
  "criteria": [
    { "id": "coverage",   "weight": 0.4, "desc": "Mỗi AC có ≥1 case positive và ≥1 negative/biên" },
    { "id": "concrete",   "weight": 0.25, "desc": "Dữ liệu test cụ thể, kết quả mong đợi quan sát được" },
    { "id": "traceable",  "weight": 0.2, "desc": "Mỗi case trích ID của AC" },
    { "id": "no_invent",  "weight": 0.15, "desc": "Không bịa nghiệp vụ ngoài story" }
  ]
}
```

| Vòng | Điểm | Nhận xét của evaluator | Quyết định |
|:---:|:---:|---|---|
| 1 | 0,62 | AC2, AC4 thiếu case negative; 3 case dùng "dữ liệu hợp lệ" chung chung | Sửa |
| 2 | 0,81 | Còn thiếu case biên cho thời hạn link | Sửa |
| 3 | 0,83 | Cải thiện < 0,03 | **Dừng**: trả bản tốt nhất (0,83) + nhãn "chưa đạt ngưỡng" |

- **Evaluator độc lập**: prompt khác, ngữ cảnh khác (không thấy "lý lẽ" của generator), có thể là model khác. Tự chấm bài của chính mình thường dễ dãi.
- **Grounded**: tiêu chí nào kiểm tra được bằng code (đủ AC, đúng schema) thì **chấm bằng code**; model chỉ chấm phần cần phán đoán.
- **Giữ best-so-far**: vòng sau chưa chắc tốt hơn vòng trước.

## 4. Tổng hợp không bịa, xuống cấp có kiểm soát

- Bước tổng hợp **chỉ dùng khẳng định có trong output của worker**, mỗi khẳng định truy được về worker + bằng chứng.
- Kết quả có độ tin cậy thấp được **gắn nhãn** ("chưa đạt ngưỡng", "1/3 worker lỗi"), **không** được viết thành kết luận chắc chắn.
- **Failure injection**: cố ý cho một worker timeout. Hệ thống đúng phải: mở circuit breaker → dùng fallback hoặc bỏ phần đó → trả kết quả **một phần** kèm trạng thái rõ → ghi log.

## Lỗi thường gặp

| ❌ Anti-pattern | ✅ Cách đúng |
|---|---|
| Dùng orchestrator cho luồng đã biết trước | Chaining/routing đơn giản hơn, dễ test hơn |
| Mỗi worker một ngân sách riêng, không ai giữ tổng | Ngân sách chung cho cả lần chạy |
| Retry mọi lỗi như nhau | Bảng quyết định retry theo loại lỗi |
| Evaluator = chính generator tự chấm | Evaluator độc lập + phần chấm bằng code |
| "Sửa đến khi đạt" | Tối đa 3 vòng, dừng khi không cải thiện, giữ best-so-far |
| Một worker chết → cả hệ thống báo lỗi chung chung | Circuit breaker + kết quả một phần + trạng thái |

## 🛠️ Lab CP6 · Router + evaluator + circuit breaker

:::lab Lab CP6 · ⏱ 90 phút · thư mục `labs/cp6-orchestrator/`
**Mục tiêu:** quan sát orchestrator xử lý routing, ngân sách, evaluator loop, worker hỏng; rồi chọn pattern và rubric cho mock project.

**Phần A: mô phỏng (30')**
1. Chạy kịch bản chuẩn và đọc từng dòng log:
   ```sh
   npm run cp6 -- --story US-102
   ```
   Thấy: router phân loại → lead lập kế hoạch → worker chạy song song → tổng hợp → evaluator chấm từng vòng → optimizer gửi góp ý cho đúng worker có lỗi.
2. Gây lỗi có chủ đích:
   ```sh
   npm run cp6 -- --story US-102 --inject timeout     # worker security timeout liên tục → circuit breaker
   npm run cp6 -- --story US-102 --budget-steps 5     # hết ngân sách → best-so-far + trạng thái
   npm run cp6 -- --story US-104 --threshold 0.95     # ngưỡng quá cao → dừng sau 3 vòng / không cải thiện
   ```
3. Ghi vào `observations.md`: mỗi lệnh → trạng thái cuối, cơ chế nào kích hoạt, dòng log làm bằng chứng.

**Phần B: mock project (60')**
4. Viết `pattern-choice.md` theo mẫu ở mục 1: pattern đã chọn, **vì sao không chọn cái đơn giản hơn**, khi nào đổi quyết định.
5. Viết `rubric.json` cho đầu ra chính của project (3–5 tiêu chí, trọng số, ngưỡng, max 3 vòng).
6. Chạy một vòng evaluator-optimizer thật: generator (agent/subagent) tạo → reviewer (subagent **khác prompt**) chấm theo rubric → sửa. Tối đa 3 vòng, ghi bảng điểm từng vòng.
7. *(🟡)* Viết bảng chính sách retry/ngân sách cho project (theo bảng ở mục 2).

**Definition of Done**
- [ ] Đã chạy 4 lệnh mô phỏng, `observations.md` giải thích đúng cơ chế của từng lệnh
- [ ] `pattern-choice.md` có lập luận "vì sao không đơn giản hơn"
- [ ] `rubric.json` có trọng số + ngưỡng + giới hạn vòng
- [ ] Có bảng điểm evaluator ≥ 2 vòng trên đầu ra thật của project

**Evidence nộp mentor:** `observations.md`, `pattern-choice.md`, `rubric.json`, bảng điểm các vòng.
:::

## Áp dụng vào mock project

- Phần **"tại sao chọn pattern này"** là câu hỏi gần như chắc chắn có trong buổi interview cuối.
- Demo nên có **một lần cố ý gây lỗi** (worker timeout hoặc hết ngân sách) để thấy hệ thống xuống cấp có kiểm soát. Điểm cộng rất lớn.
- Ghi chi phí (token/thời gian) của một lần chạy đầy đủ.

## Tự kiểm tra

{{quiz}}

## Câu hỏi checkpoint với mentor

{{interview}}

## Cổng checkpoint CP6

:::gate Hoàn tất cả 3 mục để qua CP6
- [ ] Quiz CP6 đạt **≥ 80% câu 🔴 Bắt buộc**
- [ ] Đã nộp **evidence lab** (observations, pattern-choice, rubric, bảng điểm)
- [ ] **Mentor đã xác nhận** sau buổi hỏi đáp
:::

## Đọc thêm

- Roadmap chính thức: [6 · Orchestrator](https://roadmap-knowledge-flow.vercel.app/#roadmap-m6), [Choosing the right pattern](https://roadmap-knowledge-flow.vercel.app/#roadmap-x2)
- Anthropic: [Building effective agents](https://www.anthropic.com/engineering/building-effective-agents) (bài gốc của 5 pattern)
- [Exponential backoff and jitter](https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/) (AWS Architecture Blog)
- Martin Fowler: [Circuit Breaker](https://martinfowler.com/bliki/CircuitBreaker.html)
