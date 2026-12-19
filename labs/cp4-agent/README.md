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

```sh
cd labs
npm run cp4 -- --scenario happy --story US-102
npm run cp4 -- --scenario lazy
npm run cp4:all                                  # mọi kịch bản + bảng so với kỳ vọng
npm run cp4 -- --scenario happy --max-turns 2    # thử nghiệm: giới hạn vòng quá chặt
```

Mỗi lần chạy, harness **xoá output cũ của story** trước khi bắt đầu, để kịch bản "xong ảo" không ăn may nhờ file của lần chạy trước.

## Chạy với Claude API thật (🟢 tuỳ chọn, tốn phí)

```sh
ant auth login                       # hoặc đặt ANTHROPIC_API_KEY
npm run cp4 -- --backend claude --story US-102
```

Cùng harness, cùng tool, cùng guard; chỉ đổi "bộ não". Model pin trong `shared/config.json`, request bật fallback phía server (`fallbacks: "default"`). So sánh trace với FakeModel: số vòng, token, model có tự gọi `validate_testcases` không.
