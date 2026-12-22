# Lab CP7 · Dây chuyền TestGen

Workflow 4 bước chạy trên 10 story, mô phỏng (không tốn API; token và thời gian là **số mô phỏng**):

**gate_story** (code) → **route** (luật + ngưỡng tin cậy) → **generate** (gọi model theo prompt của nhánh) → **gate_output** (code, sửa tối đa 1 lần)

Mỗi bước: **retry riêng** (chỉ lỗi tạm thời, tối đa 3, backoff + jitter) · `reject` → **human queue** · hết lượt / lỗi vĩnh viễn → **dead-letter queue** · có **timeout cả lần chạy** · **kill switch** · **model ID pin** trong `config.json`.

| File | Dùng để |
|---|---|
| `workflow.mjs` | **Đọc file này**: mảng `steps`, `withRetry`, human queue / DLQ, kill switch, báo cáo chi phí |
| `steps.mjs` | 4 bước: kiểm chất lượng story, routing theo ngưỡng, sinh case, kiểm output + sửa có giới hạn |
| `config.json` | Model pin, phiên bản prompt, `ai_enabled`, giới hạn retry/sửa/timeout, ngưỡng router, giá để ước lượng chi phí |
| `prompts/*.v3.md` | Prompt của từng nhánh (ui, api, bug, generic). Phiên bản + mã băm được ghi vào `runs.jsonl` |
| `fake-model.mjs` | Model giả lập: lấy case từ fixtures, `--flaky` gây lỗi tạm thời, US-110 cố ý trích AC không tồn tại |
| `out/` | `report.md`, `human-queue.jsonl`, `dead-letter.jsonl`, `runs.jsonl` (ghi nối qua các lần chạy), `cases/*.testcases.json` |
| `compare.mjs` | So sánh 3 kiểu workflow (single / sectioning / evaluator): chất lượng, chi phí, độ trễ |
| `cost-report.mjs` | Đọc `out/runs.jsonl` → chi phí mỗi việc xong, p50/p95, so với `slo` trong `config.json` |
| `workflow-choice.md` | Mẫu ghi quyết định bạn điền (🟡) |

## Phần A: chạy và quan sát

```sh
cd labs
npm run cp7                      # cả 10 story
npm run cp7 -- --kill-switch     # tắt AI: mọi story vào human queue, 0 lời gọi model
npm run cp7 -- --flaky 0.5       # mỗi lời gọi model lỗi tạm thời 50%
```

Kết quả mong đợi của lần chạy chuẩn và **vì sao**:

| Story | Kết thúc | Vì sao |
|---|---|---|
| US-101, 102, 103, 104 | xong | Đủ mẫu, có AC, router ≥ 0,80 → nhánh chuyên biệt, output qua gate |
| US-106 | xong | Mẫu **báo lỗi** (không phải "Là…, tôi muốn…") vẫn hợp lệ → nhánh `bug` |
| US-107 | xong · **cần review** | Vừa màn hình vừa API → router 0,75 (0,50–0,80) → nhánh generic + nhãn |
| US-105 | human queue (gate_story) | Chưa có AC, thiếu "để…", từ mơ hồ "nhiều lần" → chặn **trước khi** tốn tiền |
| US-108 | human queue (gate_story) | Câu nghi prompt injection trong story → không đưa cho model |
| US-109 | human queue (route) | Story báo cáo: không khớp nhánh nào, confidence 0 → không đoán |
| US-110 | **dead-letter** (gate_output) | Output trích AC4 không tồn tại; sửa 1 lần vẫn sai → DLQ, chạy lại thủ công sau khi xem xét |

Với `--flaky 0.5` (seed mặc định): US-102 thành công ở lần 2, US-107 ở lần 3 (429 → chờ đúng `retry-after`), **US-103 hết 3 lần → DLQ**. Đổi `--seed` để thấy kịch bản khác.

## Thử thêm

- `AI_ENABLED=false npm run cp7` (PowerShell: `$env:AI_ENABLED='false'; npm run cp7`): kill switch qua biến môi trường.
- `npm run cp7 -- --run-timeout 15`: hết thời gian cả lần chạy → các story sau **không bị mở dở**, ghi "chưa xử lý".
- `npm run cp7 -- --only US-110`: chạy lại thủ công một item trong DLQ (đúng lệnh ghi trong `dead-letter.jsonl`).
- Sửa `config.json`: `"model": "claude-opus-latest"` → workflow **từ chối chạy** (model chưa pin). Nhớ sửa lại.
- Sửa `confidence.high` từ 0,8 thành 0,7 → US-107 đi nhánh chuyên biệt `ui`. Hợp lý không? Cần đo gì trước khi đổi?

## Phần C và D: chất lượng so với chi phí (🟡)

```sh
npm run cp7:compare                          # 3 kiểu workflow trên cùng 5 story
npm run cp7:compare -- --miss-single 0.05    # giả sử model ít sót hơn: song song còn đáng không?
npm run cp7 && npm run cp7:cost              # báo cáo chi phí của lần chạy gần nhất
npm run cp7:cost -- --per-day 50             # ước lượng chi phí tháng
```

- `compare.mjs` dùng **giả định** về tỉ lệ sót case (in ra cuối bảng). Mục đích là tập cách ra quyết định; với project thật, thay giả định bằng số đo trên eval set của bạn.
- `report.md` ghi chi phí trung bình của **riêng các story xong**; `cp7:cost` chia **tổng tiền, kể cả story vào DLQ**, cho số story xong. Con số thứ hai mới là chi phí thật để có một kết quả dùng được.

## Phần B (mock project)

Vẽ workflow của project (bước, gate, nhánh chuyển người), cài tối thiểu **2 gate bằng code + 1 nhánh escalate + kill switch qua biến môi trường + model ID pin**, rồi viết mục **"Vận hành"** trong README theo mẫu ở trang CP7.
