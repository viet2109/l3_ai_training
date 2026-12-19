# Failure log (CP4)

Chạy `npm run cp4:all` (hoặc từng kịch bản), mở file trace tương ứng trong `cp4-agent/traces/` và điền bảng.

| Kịch bản | Trạng thái cuối | Guard / cơ chế nào bắt | Lớp lỗi (failure taxonomy) | Dòng trace làm bằng chứng |
|---|---|---|---|---|
| happy | | *(không guard nào: completion gate PASS)* | | |
| loop | | | | |
| lazy | | | | |
| bad-args | | | | |
| hallucinated-tool | | | | |
| truncated | | | | |
| refusal | | | | |
| oscillate *(trước khi làm TODO)* | | | | |
| oscillate *(sau khi làm TODO)* | | | | |

Lớp lỗi tham khảo: lặp / không tiến triển · bịa tool / tham số · bịa sự thật · xong sớm ("xong ảo") · bị từ chối quyền · hết ngân sách · output bị cắt · model từ chối · injection.

**Vì sao `lazy` không được tính là thành công?** *(2–3 dòng)*

**Kịch bản `oscillate` trước khi có detectOscillation tốn bao nhiêu vòng? Nếu mỗi vòng là một lời gọi model thật thì chuyện gì xảy ra với chi phí?** *(1–2 dòng)*

**Ở đâu trong `agent.mjs` xử lý từng `stop_reason` và từng giới hạn?** *(ghi số dòng)*
