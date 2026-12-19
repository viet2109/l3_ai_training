# Lab CP6 · Router + evaluator + circuit breaker

Mô phỏng (không tốn API; thời gian và token là **số mô phỏng**) một orchestrator đầy đủ:

**router** (luật) → **lead** lập kế hoạch → **worker song song** → **tổng hợp** → **evaluator** chấm theo rubric → **optimizer** gửi góp ý đúng worker → lặp có giới hạn, luôn giữ bản tốt nhất.

| File | Dùng để |
|---|---|
| `orchestrator.mjs` | **Đọc file này**: ngân sách chung, retry theo loại lỗi, circuit breaker, vòng evaluator-optimizer, best-so-far, nhãn kết quả |
| `evaluator.mjs` | Evaluator độc lập: chấm 4 tiêu chí bằng code + gate cứng (validator). Không thấy "lý lẽ" của worker |
| `rubric.json` | Ngưỡng 0,85 · tối đa 3 vòng · dừng nếu cải thiện < 0,03 · trọng số 4 tiêu chí |
| `workers.mjs` | "Diễn viên" đóng vai lead + worker: cố ý sai ở vòng 1, sửa khi có góp ý; với US-104 cố chấp giữ một con số tự nghĩ ra |
| `../shared/lib/resilience.mjs` | Lỗi tạm thời / vĩnh viễn, backoff + jitter (tôn trọng `retry-after`), circuit breaker 3 trạng thái |
| `../shared/lib/router.mjs` | Router bằng từ khoá: route + confidence + lý do |
| `observations.md` | Mẫu ghi quan sát 4 lệnh (evidence nộp mentor) |
| `pattern-choice.md` | Mẫu văn bản chọn pattern cho mock project |
| `out/` | `<kịch bản>.result.json` (trạng thái, nhãn, bảng điểm, ngân sách, sự kiện) và `<kịch bản>.rounds.md` (bảng điểm từng vòng) |

## Phần A: 4 lệnh cần chạy

```sh
cd labs
npm run cp6 -- --story US-102                    # kịch bản chuẩn
npm run cp6 -- --story US-102 --inject timeout   # worker bảo mật timeout liên tục
npm run cp6 -- --story US-102 --budget-steps 5   # không đủ ngân sách cho vòng 2
npm run cp6 -- --story US-104 --threshold 0.95   # ngưỡng quá cao
```

| Lệnh | Bạn sẽ thấy |
|---|---|
| chuẩn | Router `ui` 0,95 → lead tạo 3 worker → vòng 1 được **0,74** (AC4 thiếu case, dữ liệu chung chung, trích sai AC5, số "24" không có nguồn) → optimizer **chỉ gọi lại 2 worker có lỗi** → vòng 2 được **1,00** → `done` |
| `--inject timeout` | Retry 3 lần (backoff 1s, 2s, có jitter) → circuit **OPEN** → vòng 2 **fail fast**, không chờ 8s → vòng 3 **HALF_OPEN** cho 1 lời gọi thử → lỗi → OPEN lại → `partial`: thiếu phần bảo mật, AC2 chưa qua gate, **dù điểm 0,95 ≥ ngưỡng** |
| `--budget-steps 5` | Lập kế hoạch + 3 worker = 4 bước; vòng 2 cần 2 bước nhưng chỉ còn 1 → dừng **trước khi** vượt → `budget_exhausted`, trả vòng 1 (0,74) kèm nhãn |
| `--threshold 0.95` | US-104: vòng 2 được 0,93 (vẫn còn "200.000đ" tự nghĩ ra) → vòng 3 sửa quá tay, **tụt** còn 0,86 → dừng vì không cải thiện → trả **vòng 2** → `below_threshold` |

Điền `observations.md`: mỗi lệnh → trạng thái cuối, cơ chế nào kích hoạt, dòng log `[t=…]` làm bằng chứng.

## Thử thêm (🟡)

- `--inject 429`: worker negative & biên bị rate limit → chờ **đúng** `retry-after` 2s (không dùng backoff tự tính) → thành công, breaker không mở.
- `--inject 400`: lỗi vĩnh viễn → **không retry**, không gọi lại ở vòng sau, breaker không đếm (dịch vụ vẫn khoẻ, chỉ request hỏng) → `partial` + báo người.
- `--inject timeout --cooldown 30`: thời gian nghỉ dài hơn → vòng 3 vẫn fail fast, không có half-open.
- `--story US-104 --threshold 0.95 --max-rounds 5`: vẫn dừng ở vòng 3, cho thấy điều kiện "không cải thiện" độc lập với "đủ số vòng".
- Sửa trọng số trong `rubric.json` (ví dụ `no_invent` 0,15 → 0,35 và `coverage` 0,4 → 0,2) rồi chạy lại US-104: quyết định có đổi không? Vì sao rubric phải chốt **trước** khi chạy?
- `--story US-107` (router không chắc → nhánh generic + nhãn), `US-106` (nhánh bug → worker tái hiện lỗi), `US-105` / `US-108` / `US-109` (chuyển người **trước khi** tốn tiền).

## Đọc code theo thứ tự

1. `callWorker()` trong `orchestrator.mjs`: ngân sách → circuit breaker → gọi → phân loại lỗi → backoff.
2. Vòng `for (round…)`: kiểm ngân sách trước vòng, tổng hợp, evaluator, 3 điều kiện dừng, optimizer.
3. `finalize()`: trạng thái + nhãn; kết quả yếu không bị "nâng cấp" thành kết luận chắc chắn.

## Phần B (mock project, agent thật)

Viết `pattern-choice.md` và `rubric.json` cho đầu ra chính của project, rồi chạy một vòng evaluator-optimizer thật trong Claude Code: generator và reviewer là **2 subagent khác prompt**, chấm theo rubric của bạn, tối đa 3 vòng, ghi bảng điểm từng vòng (giống `out/*.rounds.md`).
