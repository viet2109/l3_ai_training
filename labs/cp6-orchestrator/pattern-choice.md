# pattern-choice.md (mẫu)

> Chép file này sang mock project rồi điền. Mentor gần như chắc chắn hỏi: **"Vì sao chọn pattern này, sao không đơn giản hơn?"**
> Thang leo: 1 lần gọi model → workflow (chaining / routing) → agent → multi-agent / orchestrator. Chỉ leo khi **đo được** bậc trên tốt hơn.

## Pattern đã chọn: <chaining / routing / parallelization / orchestrator-workers / evaluator-optimizer / kết hợp>

**Input của project**
- Có những loại input nào? Khác nhau đến mức cần prompt riêng không?

**Các bước đã biết trước chưa?**
- Nếu biết trước → chaining/routing (workflow). Nếu không biết trước cần những phần việc nào → orchestrator-workers.

**Vì sao KHÔNG chọn cái đơn giản hơn**
- Đã thử phương án đơn giản hơn chưa? Kết quả đo (trên cùng bộ input, cùng ngân sách):

| Phương án | Chất lượng (theo rubric) | Chi phí / lần chạy | Thời gian |
|---|---|---|---|
| Đơn giản hơn: … | | | |
| Đã chọn: … | | | |

**Evaluator-optimizer** (nếu dùng)
- Rubric: `rubric.json` (tiêu chí, trọng số, ngưỡng, tối đa 3 vòng)
- Evaluator độc lập thế nào (khác prompt / ngữ cảnh / model)? Tiêu chí nào chấm bằng code?
- 1 vòng sửa tăng điểm bao nhiêu? Vòng 3 còn đáng không?

**Ngân sách mỗi lần chạy**
- Số bước: … · Token / chi phí: … · Thời gian: … · Fan-out: …
- Hết ngân sách thì trả gì, gắn nhãn gì?

**Chính sách retry** (theo loại lỗi)

| Loại lỗi | Retry? | Cách làm |
|---|---|---|
| Tạm thời (429, 529, 5xx, timeout) | | |
| Output sai schema | | |
| Vĩnh viễn (400, 401/403, refusal) | | |

**Điều kiện đổi quyết định**
- Khi nào sẽ đổi sang pattern khác? (ví dụ: input thành epic lớn, không biết trước số phần việc)
