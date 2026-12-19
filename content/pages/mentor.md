# 🧑‍🏫 Mentor Kit

Dành cho mentor kèm **1 mentor : 2 mentee**. Vai trò của mentor là **hỗ trợ, giải đáp, xác nhận (verify)** từng checkpoint, không phải giảng lại toàn bộ nội dung. Trang này có sẵn agenda, cách đặt câu hỏi, tiêu chí kết luận và các dấu hiệu cần can thiệp.

## Thời gian mentor cần (ước lượng)

| Việc | Tần suất | Thời lượng |
|---|---|---|
| Buổi checkpoint chung (cả 2 mentee) | 1 lần/tuần | 45–60' |
| Xem trước evidence | Trước mỗi checkpoint | 15–20' |
| Trả lời hỏi đáp trong nhóm chat | Rải rác | ≤ 15'/ngày |
| Mock interview + Final demo | Tuần 4 | 30' + 45' mỗi mentee |

**Tổng: khoảng 1,5–2 giờ/tuần**, tuần 4 khoảng 3 giờ.

## Agenda mẫu

### Kick-off 1:2 (45')

1. (10') Làm quen: vai trò, dự án hiện tại, đã dùng AI tới đâu (L2c thực tế ra sao).
2. (10') Giới thiệu trang này: 9 checkpoint, cách tick, quiz, evidence, [Cách học & đánh giá](#/p/how).
3. (10') Chốt **lịch cố định**, kênh hỏi đáp, Google Sheet theo dõi, quy tắc dữ liệu.
4. (10') Mentee kể ý tưởng project; mentor giúp **thu hẹp phạm vi**.
5. (5') Việc tuần 0–1, hạn brief **Thứ Sáu 25/12**.

### Buổi checkpoint chung (45–60')

| Phút | Nội dung |
|:---:|---|
| 0–5 | Check-in: mỗi người 1 câu "tuần này vướng gì nhất" |
| 5–20 | **Mentee A**: đi qua evidence (5') → 2–3 câu hỏi trọng yếu + đào sâu (10') |
| 20–35 | **Mentee B**: tương tự |
| 35–45 | Lỗ hổng chung, giải thích lại 1–2 khái niệm, mentee giải thích chéo cho nhau |
| 45–50 | Chốt kết luận từng CP, việc tuần tới, cập nhật Sheet |

:::tip Hai mentee cùng buổi là một lợi thế
Cho mentee B nghe mentee A trả lời rồi hỏi B: "bạn đồng ý không, project của bạn khác chỗ nào?". Vừa tiết kiệm thời gian, vừa kiểm tra được hiểu thật hay học thuộc.
:::

### Mock interview (30'/mentee, Thứ Hai–Thứ Ba tuần 4)

Demo thử 10' (không ngắt) → 5 câu hỏi ngẫu nhiên (dùng [Luyện phỏng vấn](#/interview), bật đồng hồ) → 5' góp ý: 1 điểm mạnh, 2 điểm cần sửa trước buổi chính.

### Final Demo & Interview 1-1 (45'/mentee)

Demo 10–12' theo [kịch bản demo](#/p/project) → phỏng vấn ~25' (ưu tiên CP4–CP7, đào sâu vào chính project) → 5–8' kết luận và góp ý. Chấm theo [rubric](#/p/project).

## Cách verify một checkpoint

1. **Trước buổi gặp:** xem evidence đã nộp. Đánh dấu chỗ muốn hỏi.
2. **Chọn 2–3 câu** từ ngân hàng [Luyện phỏng vấn](#/interview) (lọc theo CP, ưu tiên 🔴). Mỗi câu có sẵn mục *"Câu trả lời tốt cần có"* để đối chiếu.
3. Với mỗi câu: nghe trả lời theo **khung 5 ý** → hỏi **1 câu đào sâu** → yêu cầu **"chỉ cho tôi xem"** (mở file, chạy lệnh, đọc trace).
4. **Kết luận:**

| Kết luận | Khi nào |
|---|---|
| ✅ **Đạt** | Trả lời được câu 🔴, gắn với project của mình, evidence khớp |
| ✅ **Đạt, có ghi chú** | 🔴 ổn, một vài mục 🟡 còn yếu: ghi việc bổ sung, không chặn tiến độ |
| ⏸️ **Chưa đạt, hẹn lại** | Thiếu 🔴 hoặc không giải thích được evidence của chính mình: ghi **việc cụ thể** cần làm + hẹn 15' bổ sung |

Đạt thì mentee tick mục **"Mentor đã xác nhận"** trong Cổng checkpoint (hoặc mentor tick trên máy mentee).

### Câu hỏi đào sâu dùng được cho mọi checkpoint

- "**Vì sao** không làm đơn giản hơn?" (kiểm tra hiểu đánh đổi)
- "**Nếu** bước X lỗi / input xấu / API chết thì chuyện gì xảy ra?" (lưới an toàn)
- "**Chỉ cho tôi** chỗ đó trong code / trace." (thực hành thật)
- "Bạn **đo** bằng gì? Trước và sau khác nhau bao nhiêu?" (evidence)
- "**Ai** duyệt hành động này? Ai chịu trách nhiệm khi sai?" (quyền, owner)

### Dấu hiệu hiểu thật và dấu hiệu học thuộc

| Hiểu thật | Học thuộc |
|---|---|
| Giải thích bằng ví dụ của chính project | Đọc lại định nghĩa y như tài liệu |
| Trả lời được "vì sao" và "khi nào không dùng" | Chỉ trả lời được "là gì" |
| Kể được lỗi đã gặp và cách sửa | Mọi thứ "chạy ngon, không có vấn đề gì" |
| Mở đúng file, giải thích từng dòng quan trọng | Code do AI viết nhưng không đọc được |

## Dấu hiệu cần can thiệp sớm

| Dấu hiệu | Can thiệp |
|---|---|
| Trễ > 1 checkpoint | Gọi riêng 15', cùng cắt phạm vi: chỉ 🔴 + DoD lab, bỏ 🟢 |
| Thứ Năm tuần 2 project chưa chạy được gì | Thu nhỏ đề tài, hoặc dùng TestGen làm nền |
| Nộp evidence nhưng không giải thích được | Hẹn lại, yêu cầu tự viết lại một phần nhỏ không dùng AI |
| Sa đà làm 🟢 trong khi 🔴 chưa xong | Nhắc thứ tự ưu tiên ở [Lộ trình](#/p/plan) |
| Im lặng, không hỏi | Chủ động nhắn giữa tuần: "đang ở đâu, vướng gì?" |
| Lo lắng vì quiz đầu vào thấp | Nhắc: quiz đầu vào là điểm xuất phát, không phải đánh giá |

## Google Sheet theo dõi (gợi ý cột)

| Mentee | Vai trò | Project | CP1 | CP2 | … | CP9 | Ghi chú | Rủi ro | Checkpoint tiếp |
|---|---|---|---|---|---|---|---|---|---|
| A | Tester | TestGen | ✔ link | ✔ link | … | ○ | Yếu phần holdout | Dự án chính gấp tuần 2 | CN 03/01 |

Mỗi ô CP: trạng thái (○ ◐ ● ✔) + link evidence. Mentee có thể dán **báo cáo tự động** từ trang [Tiến độ của tôi](#/progress).

## Cùng hoàn thiện roadmap và checklist

Chương trình khuyến khích **mentor và mentee cùng tinh chỉnh** roadmap/checklist. Sau mỗi checkpoint, ghi nhanh:

- Mục nào **khó hiểu** hoặc **mơ hồ**? Mục nào **thừa**, mục nào **thiếu**?
- Thời gian thực tế so với ước lượng (cột "giờ" trên mỗi module)?
- Câu hỏi nào mentee hay trả lời sai → thêm vào quiz hoặc sửa phần giải thích.

Nội dung trang nằm ở `content/` (Markdown + JSON), sửa trực tiếp được: xem `README.md` của repo, mục *Đóng góp nội dung*. Mentee qua chương trình có thể làm **mentor batch sau** (Q2/2027): các mục 🟢 và trang này là bước chuẩn bị.
