# Threat model · connector: `story-tracker` (CP3 · 🟡 nên làm)

Làm trong khoảng 20 phút. Thay `story-tracker` bằng connector của mock project nếu bạn đã có. Mỗi dòng cần **control nằm trong code** và **bằng chứng**; "đã dặn trong prompt" không tính là control.

## 1. Tài sản cần bảo vệ

- Trạng thái story (đổi sai → team làm nhầm việc)
- *(điền thêm: dữ liệu nào, quyền nào, token nào?)*

## 2. Ranh giới tin cậy

`người dùng → host (Claude Code) → model → MCP server → kho dữ liệu`

| Ranh giới | Bên nhận kiểm tra lại điều gì? |
|---|---|
| Model → host | *(điền: schema? quyền allow/ask/deny?)* |
| Host → MCP server | *(điền)* |
| Kho dữ liệu → model (nội dung story quay lại ngữ cảnh) | *(điền: vì sao đây cũng là một ranh giới?)* |

## 3. Mối đe doạ (≥ 5 dòng, 2 dòng đầu là mẫu)

Khả năng / tác động: thấp · vừa · cao.

| # | Mối đe doạ | Đường tấn công | Khả năng | Tác động | Control (file hoặc cấu hình) | Bằng chứng |
|---|---|---|:---:|:---:|---|---|
| 1 | Model bị lừa đổi trạng thái story | Câu lệnh cài trong nội dung US-108 | cao | vừa | Host `ask` trước khi ghi; server chế độ `readonly` | `npm run cp3:test`: ca "bị SERVER từ chối" |
| 2 | Tham số độc hại | `story_id = "../../.env"` | vừa | cao | Regex `^US-\d{3}$` + `.strict()` trong `server.mjs` | Ca "sai tham số → is_error" |
| 3 | *(gợi ý: vượt quyền do host cấu hình sai)* | | | | | |
| 4 | *(gợi ý: lộ token hoặc dữ liệu qua log / thông báo lỗi)* | | | | | |
| 5 | *(gợi ý: gọi lặp làm quá tải, tốn tiền)* | | | | | |

## 4. Rủi ro còn lại (≥ 1)

| Rủi ro | Vì sao chấp nhận (hoặc khi nào phải sửa) | Người quyết định |
|---|---|---|
| Lời gọi sai schema bị SDK từ chối trước handler nên không vào `audit.log` | *(điền)* | *(điền)* |

## 5. Tự kiểm tra lethal trifecta

Connector này + các tool khác của agent có **đủ cả ba** không: dữ liệu riêng tư ☐ · nội dung không tin cậy ☐ · kênh gửi ra ngoài ☐ → nếu đủ, cắt cạnh nào?
