# 🧭 Cách học & đánh giá

Chương trình đánh giá bạn **làm được gì** và **giải thích được gì**, không đánh giá thuộc được bao nhiêu. Trang này giải thích các ký hiệu, cách tính trạng thái, và mentor sẽ xác nhận checkpoint như thế nào.

## Ba cấp độ nội dung

{{tierlegend}}

Mỗi module chia nội dung thành 3 hộp:

- **🔴 Bắt buộc**: nền tảng của checkpoint. Thiếu một mục là **chưa qua**. Câu hỏi của mentor chủ yếu rơi vào đây.
- **🟡 Nên biết**: làm bạn **vững** ở L3+. Mentor có thể hỏi 1–2 câu; trả lời chưa tốt thì được **ghi nhận để bổ sung**, không làm trượt checkpoint.
- **🟢 Mở rộng**: dành cho người **tiến nhanh** hoặc muốn **làm mentor batch sau**. Không bắt buộc, không ảnh hưởng kết quả.

Trong từng mục còn có ký hiệu cách đánh giá:

| Ký hiệu | Loại | Mentor đánh giá bằng | "Đạt" nghĩa là |
|:---:|---|---|---|
| 📖 | Lý thuyết | **Hỏi – đáp** | Tự giải thích được bằng lời của mình, có ví dụ, trả lời được câu hỏi đào sâu |
| 🛠️ | Thực hành | **Sản phẩm / evidence** | Làm được, chạy được, chỉ ra được trong code/file/trace |

:::key Khi nào được tick một mục?
Chỉ tick khi bạn **tự giải thích được mà không nhìn tài liệu** (📖) hoặc **đã làm và có bằng chứng** (🛠️). Đọc xong chưa phải là biết.
:::

## Khung trả lời 5 ý

Khi mentor hỏi về một khái niệm, hãy trả lời theo khung này (đây cũng là cách roadmap mô tả mỗi checkpoint):

| # | Ý | Ví dụ với "Completion gate" (CP4) |
|:---:|---|---|
| 1 | **Khái niệm**: tên gọi, thuộc nhóm nào | Một guard của agent loop |
| 2 | **Định nghĩa**: bằng lời của bạn | Bước kiểm chứng bằng code trước khi chấp nhận "xong" |
| 3 | **Khi nào áp dụng** | Mọi agent có thể tự tuyên bố hoàn thành |
| 4 | **Ví dụ / case study** | Agent nói đã viết 12 test case nhưng file chưa tồn tại |
| 5 | **Bạn đã áp dụng ở đâu** | Stop hook chạy validator trong mock project, xem `hooks/…` |

Ý số 5 phân biệt **L3** với **L2**: bạn không chỉ biết, bạn **đã làm**.

## Trạng thái của mỗi checkpoint

| Ký hiệu | Trạng thái | Điều kiện |
|:---:|---|---|
| ○ | Chưa bắt đầu | Chưa tick gì, chưa làm quiz |
| ◐ | Đang học | Đã tick ít nhất 1 mục hoặc đã làm quiz |
| ● | **Sẵn sàng checkpoint** | Tick đủ **🔴 Bắt buộc** + **Definition of Done của lab** + quiz đạt **≥ 80% câu 🔴** |
| ✔ | **Đã qua checkpoint** | Tick đủ **Cổng checkpoint** cuối trang (gồm mục *Mentor đã xác nhận*) |

Trạng thái hiện ở menu trái và trang [Tiến độ của tôi](#/progress). Tất cả lưu trên trình duyệt của bạn.

## Quiz là để tự kiểm tra, không phải bài thi

- Mỗi module có **10–12 câu tình huống**: đọc kịch bản, chọn cách xử lý đúng. Mỗi câu đều có **giải thích**.
- Làm lại **không giới hạn**; câu hỏi và đáp án được xáo trộn mỗi lần.
- Ngưỡng **≥ 80% câu 🔴** chỉ để bạn biết mình **sẵn sàng gặp mentor**. Kết quả checkpoint do **mentor** quyết định qua hỏi đáp và evidence.
- Ôn ngắt quãng ở [Ôn tập trắc nghiệm](#/review) (trộn nhiều checkpoint) hiệu quả hơn làm dồn một lần.

## Evidence: nộp gì, nộp ở đâu?

Mỗi lab ghi rõ **Evidence nộp mentor**. Evidence tốt là thứ **mentor kiểm tra được trong 1–2 phút**:

| Loại | Ví dụ |
|---|---|
| Link commit / file trong repo | `prompts/extract-ac.v2.md`, `briefs/security-review.md` |
| Ảnh chụp kết quả chạy | `node validate.mjs outputs/v2` → 10/10 hợp lệ |
| Trích đoạn trace / log | 3–5 dòng trace cho thấy guard `repeat_limit` kích hoạt |
| Bảng kết quả | `results.md` so sánh v1/v2, bảng trigger test |

**Nơi nộp:** Google Sheet theo dõi của nhóm (mentor tạo, mỗi checkpoint một cột link evidence), hoặc thư mục `evidence/` trong repo mock project. Trước mỗi buổi checkpoint, vào [Tiến độ của tôi](#/progress) → **Sao chép báo cáo** → dán vào Sheet/nhóm chat.

## Mentor xác nhận checkpoint thế nào?

1. Xem **evidence** đã nộp (trước buổi gặp).
2. Chọn **2–3 câu hỏi trọng yếu** (chủ yếu 🔴), hỏi theo khung 5 ý, có **câu hỏi đào sâu**. Không hỏi hết checklist.
3. Yêu cầu **chỉ trên màn hình**: mở file, chạy lệnh, giải thích một đoạn trace.
4. Kết luận: **Đạt** · **Đạt, có ghi chú bổ sung** (thường là phần 🟡) · **Chưa đạt, hẹn lại** (thiếu 🔴, kèm việc cần làm cụ thể).

:::note Dùng AI để làm lab: được, và nên
Bạn được dùng AI tool để viết code, viết tài liệu, gỡ lỗi. Đó chính là kỹ năng của L3+. Điều kiện duy nhất: **mọi thứ bạn nộp, bạn phải giải thích được**. Mentor sẽ hỏi "đoạn này làm gì, vì sao viết vậy".
:::

## Mẹo học hiệu quả khi thời gian ít

- **Tự kiểm tra trước, đọc sau**: thử làm quiz trước khi đọc module để biết mình hổng chỗ nào, rồi đọc có trọng tâm.
- **Giải thích cho người kia**: hai mentee giải thích chéo cho nhau 1 khái niệm mỗi tuần (10'). Giảng lại được là hiểu thật.
- **Học bằng cách làm**: mỗi khái niệm gắn với một thứ trong mock project. Không gắn được thì hỏi mentor.
- **Ghi lại lỗi**: lỗi gặp trong lab là tài liệu quý nhất. Ghi vào `failure-log.md` để kể lại trong buổi demo.
