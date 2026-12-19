# 🛡️ 6 lưới an toàn

Roadmap chính thức có một **Evaluation gateway standard** áp dụng cho **mọi** module: cùng một bộ kiểm soát độ tin cậy, **nằm trong code**, **có bằng chứng**. Trang này là **bản rút gọn cho mock project chạy local**. Dùng nó như checklist trước buổi demo.

:::key Một câu tóm tắt cả trang
**Model đề xuất; code kiểm tra, giới hạn, cấp quyền và quyết định khi nào dừng.** Khi không chắc, hỏi người hoặc trả về kết quả dở với trạng thái rõ ràng, **không bao giờ đoán một cách tự tin**.
:::

## 1. Vòng lặp và chạy vô hạn

**Kiểm soát:** số vòng tối đa · ngân sách token/chi phí · timeout · phát hiện lặp (cùng lời gọi + cùng tham số) · phát hiện dao động · giới hạn độ sâu/fan-out khi giao việc · evaluator có giới hạn vòng · **trạng thái kết thúc rõ ràng**.

| Giá trị mặc định gợi ý | |
|---|---|
| Số vòng | 20–50 tuỳ loại việc (lab dùng 25) |
| Lời gọi giống hệt | ≥ 3 lần → dừng |
| Evaluator | ≤ 3 vòng |
| Độ sâu subagent / fan-out | 1–2 tầng / ≤ 3–5 worker |

- [ ] Project có giới hạn số vòng + timeout **trong code/cấu hình**
- [ ] Có ít nhất một **trace** cho thấy một giới hạn bị chạm và chương trình **dừng với trạng thái rõ ràng**

## 2. Hallucination

**Kiểm soát:** bám vào kết quả tool hoặc nguồn tài liệu · trích dẫn cho từng khẳng định · cho phép "không biết / không tìm thấy" · validate schema của output và tham số tool · kiểm chứng tất định (test, compiler, linter, tra API) · evaluator độc lập · với tài liệu dài: trích dẫn trước, trả lời sau.

| Giá trị mặc định gợi ý | |
|---|---|
| Câu không có đáp án trong eval | ≥ 10% bộ eval |
| Lời gọi tool được validate schema | 100% |

- [ ] Prompt lõi có **lối thoát "không biết"** và output được **validate bằng code**
- [ ] Có **completion gate** hoặc kiểm chứng tất định cho kết quả cuối

## 3. Retry

**Kiểm soát:** phân loại lỗi trước · chỉ retry lỗi tạm thời · backoff + jitter + `retry-after` · idempotency key · **một chủ retry** cho mỗi đường gọi · ngân sách retry cho cả lần chạy · circuit breaker · retry nội dung thì **đổi input**.

| Tình huống | Retry? | Cách làm |
|---|---|---|
| Lỗi tạm thời (429, 529, 5xx, timeout) | Có, giới hạn (3) | Backoff + jitter, tôn trọng `retry-after`; hết lượt → fallback / xếp hàng / báo người |
| Output model sai (sai schema, thiếu trường, JSON cụt) | 1–2 lần, **đổi input** | Re-prompt kèm lỗi validate cụ thể, rồi fail rõ ràng |
| Lỗi nghiệp vụ của tool (not found, conflict) | **Không retry mù** | Trả `is_error` + lý do; agent lập lại kế hoạch trong giới hạn vòng |
| Vĩnh viễn / bảo mật (400, 401, 403, bị từ chối, refusal) | **Không bao giờ** | Dừng, ghi log, báo người |
| Tác dụng phụ không idempotent (thanh toán, deploy, gửi tin, tạo bản ghi) | Chỉ với **idempotency key** | Kiểm tra trạng thái trước khi retry; không chắc thì báo người |

Giá trị mặc định: API tạm thời 3 · tool 2 · re-prompt do validate 1–2 · lập lại kế hoạch 1 · ngân sách retry ≤ 10–20% số lời gọi.

- [ ] README có **bảng chính sách retry** của project
- [ ] Không có tác dụng phụ bị lặp lại trong log khi retry

## 4. Ngân sách và độ trễ

**Kiểm soát:** giới hạn token/chi phí mỗi lần chạy và mỗi ngày · prompt caching · dùng model nhỏ hơn cho bước định tuyến/chấm điểm **khi eval cho phép**.

- [ ] Ghi được **chi phí (token) và thời gian** cho một lần chạy điển hình
- [ ] So sánh được với **baseline** (làm tay, hoặc một lần gọi đơn giản)

## 5. An toàn và hành động không đảo ngược

**Kiểm soát:** tool quyền tối thiểu · chính sách allow/ask/deny · hook trước hành động · **người duyệt** cho hành động không đảo ngược hoặc ra bên ngoài · sandbox · test injection · **cắt ít nhất một cạnh của lethal trifecta**.

Mặc định: mọi hành động **ghi / xoá / deploy / gửi** là **ask hoặc deny**.

- [ ] Tool ghi tách khỏi tool đọc; thao tác ghi cần duyệt hoặc bị giới hạn phạm vi
- [ ] Có **log lời gọi bị từ chối** và **ma trận test injection** (≥ 5 ca)
- [ ] Không có secret trong code, log hay trace

## 6. Quan sát (observability)

**Kiểm soát:** trace ID cho mỗi lần chạy · ghi model call và tool call kèm **phiên bản prompt + model ID** · phân loại lỗi (failure taxonomy) · chạy lại được (replay).

Mặc định: **100%** lần chạy được trace khi chưa lên production; khi lên production thì lấy mẫu.

- [ ] Có trace/log có cấu trúc cho mỗi lần chạy
- [ ] Có `failure-log.md`: ít nhất **một phân tích nguyên nhân gốc** của một lỗi đã gặp

## Bằng chứng mentor muốn thấy

| Lưới | Evidence |
|---|---|
| Vòng lặp | File cấu hình giới hạn + trace chạm giới hạn và thoát có trạng thái |
| Hallucination | Kết quả validate, câu bị abstain, log kiểm chứng thất bại |
| Retry | Bảng chính sách retry + một lần chạy failure injection |
| Ngân sách | Báo cáo chi phí/việc so với baseline |
| An toàn | Log phê duyệt, log lời gọi bị từ chối, ma trận injection |
| Quan sát | Mẫu trace + failure log + một phân tích nguyên nhân gốc |

Nguồn: [Evaluation gateway standard & retry decisions](https://roadmap-knowledge-flow.vercel.app/#roadmap-x1) trên roadmap chính thức.
