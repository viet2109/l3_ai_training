# 🗓️ Lộ trình 4 tuần

Tổng thời lượng gợi ý **~26 giờ trong 4 tuần** (khoảng **5–6,5 giờ/tuần**), học **ngoài giờ làm việc** hoặc tranh thủ lúc rảnh. Lộ trình cố ý **không dồn**: mỗi buổi ngắn, có lab nhỏ, có ngày dự phòng cho tuần lễ và Tết Dương lịch.

## Nhịp học mỗi tuần (gợi ý)

| Buổi | Khi nào | Làm gì | Thời lượng |
|---|---|---|:---:|
| **Buổi tối 1** | Thứ Hai hoặc Thứ Ba | Đọc module, tick các mục 🔴 khi **tự giải thích được** | 45–60' |
| **Buổi tối 2** | Thứ Tư hoặc Thứ Năm | Làm **lab** của module | 60' |
| **Buổi cuối tuần** | Thứ Bảy hoặc Chủ nhật | Áp dụng vào **mock project** + quiz + chuẩn bị evidence | 2–2,5h |
| **Checkpoint** | Chủ nhật tối hoặc Thứ Hai tối | Gặp mentor 1:2 (cả 2 mentee cùng lúc) | 45–60' |

:::tip Mẹo giữ nhịp
- **Cố định lịch** ngay từ tuần 0 (ví dụ 20:30–21:30 tối Thứ Ba và Thứ Năm). Lịch cố định dễ giữ hơn "rảnh thì học".
- Mỗi buổi chỉ một mục tiêu nhỏ: "xong phần 🔴 của CP3", "chạy xong lab CP4 phần A".
- Kẹt quá 20 phút thì **hỏi** trong kênh chung (mentor hoặc mentee kia), đừng ngồi một mình.
:::

## Lịch tổng thể

{{timeline}}

## Mốc quan trọng

| Ngày | Mốc | Đầu ra cần có |
|---|---|---|
| **Thứ Sáu 18/12** | Kick-off chương trình | — |
| **Thứ Bảy 19/12 – Chủ nhật 20/12** | Tuần 0: chuẩn bị | License + môi trường chạy được, quiz đầu vào, 2–3 ý tưởng project |
| **Thứ Sáu 25/12** | Hạn chốt **đề bài mock project** | Project brief 1 trang (mẫu ở [Mock Project](#/p/project)) |
| **Chủ nhật 27/12 hoặc Thứ Hai 28/12** | **Checkpoint #1** · 45' | Evidence CP1, CP2 + brief đã duyệt |
| **Chủ nhật 03/01 hoặc Thứ Hai 04/01** | **Checkpoint #2** · 45' | Evidence CP3, CP4 + project chạy được happy path |
| **Chủ nhật 10/01 hoặc Thứ Hai 11/01** | **Checkpoint #3** · 60' | Evidence CP5, CP6, CP7 (mốc tối thiểu L3+) |
| **Thứ Hai 11/01 – Thứ Ba 12/01** | **Mock interview** · 30'/người | Thử demo 10' + trả lời 5 câu ngẫu nhiên |
| **Thứ Năm 14/01 – Thứ Bảy 16/01** | **Final Demo & Interview 1-1** · 45'/người | Demo mock project + phỏng vấn theo checkpoint |
| **Chủ nhật 17/01** | Ngày dự phòng | — |

*Ngày demo có thể điều chỉnh theo lịch chung của chương trình. Mentor sửa trong `content/site.json`, phần `weeks` và `program`.*

## Chi tiết từng tuần

### Tuần 0 · Khởi động (19–20/12 · 1,5–2h)

- [Tuần 0 · Chuẩn bị](#/p/setup): kích hoạt AI license, cài Node.js + Git + VS Code + AI tool, chạy thử `npm run check`.
- Làm **quiz đầu vào** CP1–CP4 ở trang [Ôn tập](#/review) **trước khi học**, để biết điểm xuất phát. Điểm thấp là bình thường.
- Nghĩ **2–3 ý tưởng** mock project (xem gợi ý theo vai trò ở [Mock Project](#/p/project)).
- Kick-off 1:2 với mentor (45'): làm quen, chốt lịch cố định, kênh hỏi đáp, cách nộp evidence.

### Tuần 1 · Nền tảng (21–27/12 · ~5,5h)

| Việc | Giờ |
|---|:---:|
| [CP1 · Prompting](#/m/cp1): đọc + lab trích AC thành JSON | 2 |
| [CP2 · Skill](#/m/cp2): đọc + lab skill `testcase-writer` + skill của riêng bạn | 2,5 |
| Chốt **project brief** (hạn **Thứ Sáu 25/12**) | 0,5 |
| Bắt đầu đọc [CP3](#/m/cp3) | 0,5 |

📌 24–25/12 là Giáng sinh: tuần này nhẹ, ưu tiên xong **CP1–CP2**.

### Tuần 2 · Kết nối & Agent (28/12–03/01 · ~5,5h)

| Việc | Giờ |
|---|:---:|
| [CP3 · Tool Calling & MCP](#/m/cp3): lab MCP server + kết nối AI tool | 2,5 |
| [CP4 · Agent](#/m/cp4): lab các kịch bản lỗi + progress file trong project | 3 |

📌 Thứ Sáu 01/01 nghỉ Tết Dương lịch, cuối tuần dài: đi chơi thì dời phần C của lab CP4 sang Thứ Hai–Thứ Ba tuần 3 (đã tính buffer).
🎯 Cuối tuần 2, mock project phải **chạy được happy path end-to-end** (dù còn thô).

### Tuần 3 · Trọng tâm L3+ (04–10/01 · ~6,5h)

| Việc | Giờ |
|---|:---:|
| [CP5 · Multi-agent](#/m/cp5): brief + 2 phiên song song trên worktree | 2 |
| [CP6 · Orchestrator](#/m/cp6): pattern-choice, rubric, evaluator loop | 2,5 |
| [CP7 · Workflow](#/m/cp7): gate, escalate, kill switch, mục Vận hành | 2 |

🎯 Đây là tuần **quan trọng nhất**: CP6–CP7 là mốc tối thiểu để đánh giá L3+. Checkpoint #3 kéo dài 60'.

### Tuần 4 · Hoàn thiện & Demo (11–17/01 · ~5,5h)

| Việc | Giờ |
|---|:---:|
| [CP8 · Harness](#/m/cp8): harness-map + test hook (mức nhận biết) | 1 |
| [CP9 · RAG](#/m/cp9): RAG mini + quyết định project có cần RAG không | 1,5 |
| Hoàn thiện project: README, sơ đồ, [6 lưới an toàn](#/p/gateway) | 2 |
| Luyện demo 10' + [Luyện phỏng vấn](#/interview) | 1 |

:::info Bài 🟡 trong lab CP3, CP4, CP7 chưa tính vào số giờ trên
Threat model (CP3, ~20'), eval pass^k (CP4, ~20'), so sánh workflow + báo cáo chi phí (CP7, ~25') là phần **nên làm**. Roadmap chính thức có yêu cầu các kỹ năng này, nên hãy làm khi còn thời gian; bị chậm thì bỏ qua, vẫn qua được checkpoint.
:::

## Bị chậm thì làm gì?

Thứ tự ưu tiên khi thiếu thời gian (từ quan trọng nhất):

1. Các mục **🔴 Bắt buộc** của **CP1–CP7**.
2. **Definition of Done** của lab hoặc phần áp dụng tương đương trong mock project.
3. **Mock project** chạy được + README (demo cuối dựa vào đây).
4. Các mục **🟡 Nên biết**.
5. CP8–CP9: đọc + quiz là đủ (mức nhận biết).
6. **🟢 Mở rộng**: bỏ qua hoàn toàn nếu chậm.

:::warn Dấu hiệu cần báo mentor sớm
Trễ **quá 1 checkpoint**, hoặc tới **Thứ Năm tuần 2** mà mock project chưa có gì chạy được: báo mentor **ngay**, để cùng cắt phạm vi project chứ không dồn đến tuần cuối.
:::

## Rủi ro thường gặp và cách xử lý

| Rủi ro | Cách giảm |
|---|---|
| Dự án chính vào giai đoạn gấp | Báo sớm; dùng thứ tự ưu tiên ở trên; buổi tối ngắn 30' vẫn giữ nhịp |
| Chưa có license / hết lượt dùng | Lab chạy **offline** với FakeModel; phần dùng AI tool làm bằng gói cá nhân; không bắt buộc API |
| Lỗi cài đặt môi trường | Tuần 0 có `npm run check`; hỏi ngay trong kênh chung, mentee kia có thể giúp |
| Đề tài project quá lớn | Brief 1 trang + mentor duyệt trước 25/12; ưu tiên **bài toán nhỏ, chạy thật** |
| Học thuộc lý thuyết nhưng không làm được | Mỗi CP đều có **evidence**; mentor hỏi đào sâu "bạn đã áp dụng ở đâu" |
