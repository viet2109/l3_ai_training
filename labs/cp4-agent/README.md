# Lab CP4 · Mổ xẻ một vòng lặp agent

Agent sinh test case cho một story, chạy bằng **FakeModel** (giả lập Messages API theo kịch bản, không tốn tiền) hoặc Claude API thật (tuỳ chọn).

| File | Bộ phận harness |
|---|---|
| `agent.mjs` | Loop controller (`for` + `switch (stop_reason)`), completion gate, progress file, CLI |
| `tools.mjs` | Tool registry + `runToolSafely()` (tool có tồn tại? schema? quyền? retry lỗi tạm thời) |
| `guards.mjs` | `LIMITS`, phát hiện lặp liên tiếp, **`detectOscillation` (bạn hoàn thiện)** |
| `fake-model.mjs` | 8 kịch bản: happy, loop, lazy, bad-args, hallucinated-tool, truncated, refusal, oscillate |
| `traces/*.jsonl` | Trace mỗi lần chạy: model_call, tool_call, guard, gate, stop |
| `out/` | `US-xxx.testcases.json` (kết quả), `US-xxx.progress.json` (trạng thái ngoài hội thoại), `US-xxx.escalation.json` |
| `failure-log.md` | Bảng bạn điền |
| `eval.mjs` | **Evaluation harness** mini: chạy agent nhiều lần, chấm bằng code, tính pass@k / pass^k |
| `eval-report.md` | Mẫu báo cáo eval bạn điền (🟡) |

```sh
cd labs
npm run cp4 -- --scenario happy --story US-102
npm run cp4 -- --scenario lazy
npm run cp4:all                                  # mọi kịch bản + bảng so với kỳ vọng
npm run cp4 -- --scenario happy --max-turns 2    # thử nghiệm: giới hạn vòng quá chặt
```

Mỗi lần chạy, harness **xoá output cũ của story** trước khi bắt đầu, để kịch bản "xong ảo" không ăn may nhờ file của lần chạy trước.

## Phần D: đo độ tin cậy (🟡)

```sh
npm run cp4:eval                                        # agent v1 và v2 giả lập, 5 story × 5 lần
npm run cp4:eval -- --k 10 --seed 7                     # đổi số lần thử / seed
npm run cp4:eval -- --profile v2 --min-pass-all 0.6     # cổng phát hành: không đạt → thoát mã 1
```

`v1` và `v2` là hai agent **giả lập**: xác suất gặp từng loại lỗi nằm trong `PROFILES` ở đầu `eval.mjs`. Với seed mặc định, v1 đạt khoảng 72% mỗi lần chạy và **pass@5 = 100%**, nhưng **pass^5 = 0%**: story nào cũng có ít nhất một lần hỏng. Đó là lý do phải nhìn cả hai con số.

## Chạy với Claude API thật (🟢 tuỳ chọn, tốn phí)

```sh
ant auth login                       # hoặc đặt ANTHROPIC_API_KEY
npm run cp4 -- --backend claude --story US-102
```

Cùng harness, cùng tool, cùng guard; chỉ đổi "bộ não". Model pin trong `shared/config.json`, request bật fallback phía server (`fallbacks: "default"`). So sánh trace với FakeModel: số vòng, token, model có tự gọi `validate_testcases` không.
