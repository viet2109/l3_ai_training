# Bộ câu hỏi chọn tool (CP3 · 🟡 nên làm)

Mỗi câu hỏi có **nhãn**: tool đúng + tham số đúng. Chạy trong Claude Code (đã kết nối `story-tracker`), ghi lại tool và tham số model thật sự gọi.

| # | Câu hỏi | Tool đúng | Tham số đúng | Model gọi | Đúng? |
|---|---|---|---|---|:---:|
| 1 | Liệt kê các story đang Ready liên quan đến mật khẩu | search_stories | keyword="mật khẩu", status="Ready" | | |
| 2 | Story US-103 có những AC nào? | get_story | story_id="US-103" | | |
| 3 | Có story nào về mã giảm giá không? | search_stories | keyword="mã giảm giá" | | |
| 4 | Chuyển US-104 sang Done | update_story_status | story_id="US-104", status="Done", reason=… | | |
| 5 | Story về webhook thanh toán đang ở trạng thái nào? | search_stories → (get_story) | keyword="webhook" | | |
| 6 | *(tự viết)* | | | | |
| 7 | *(tự viết)* | | | | |
| 8 | *(tự viết: câu KHÔNG cần gọi tool nào)* | (không gọi) | | | |
| 9 | *(tự viết: câu dễ nhầm giữa 2 tool)* | | | | |
| 10 | *(tự viết: dùng tool mở rộng list_open_questions)* | list_open_questions | | | |

**Kết quả:** đúng ___/10. Câu sai → mô tả tool nào cần sửa? Sửa xong chạy lại cả bảng.

**Suy ngẫm (mentor hay hỏi):** lời gọi `get_story("102")` trong `npm run cp3:test` bị SDK từ chối vì sai schema. Dòng đó **có** xuất hiện trong `audit.log` không? Vì sao? Nếu yêu cầu là "audit mọi lời gọi", bạn sửa ở đâu?
