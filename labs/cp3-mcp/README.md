# Lab CP3 · MCP server `story-tracker`

| File | Dùng để |
|---|---|
| `server.mjs` | MCP server (stdio, MCP TypeScript SDK v2): 3 tool, 1 resource template, 1 prompt. Tìm các nhãn ★ khi đọc |
| `test-client.mjs` | Client MCP thật chạy server qua stdio và kiểm thử: `npm run cp3:test` |
| `mcp.example.json` | Mẫu `.mcp.json` để kết nối server vào Claude Code |
| `tool-selection.md` | Bộ 10 câu hỏi có nhãn tool/tham số đúng (🟡) |
| `threat-model.md` | Mẫu threat model cho connector, 2 dòng điền sẵn (🟡) |
| `audit.log`, `data/` | Tạo ra khi server chạy thật (đã nằm trong `.gitignore`) |

## Chạy

```sh
cd labs
npm run cp3:test            # client thật ↔ server qua stdio; dùng dữ liệu tạm, không đụng dữ liệu làm việc
```

## Kết nối vào Claude Code

1. Copy `labs/cp3-mcp/mcp.example.json` thành `.mcp.json` ở **gốc repo** (thư mục bạn chạy `claude`).
2. Mở phiên mới, chạy `/mcp` để xem server đã kết nối; Claude Code hỏi bạn có tin cậy server của dự án không.
3. Thử: *"Liệt kê các story đang Ready liên quan đến mật khẩu"* rồi *"Chuyển US-102 sang Done"*: host **hỏi quyền** trước khi gọi tool ghi.
4. Đổi `STORY_TRACKER_MODE` thành `readonly`, khởi động lại phiên, thử ghi lần nữa: lần này **server** từ chối, dù bạn đã đồng ý trong host.

Quyền trong `.claude/settings.json` (tên tool MCP có dạng `mcp__<server>__<tool>`):

```json
{
  "permissions": {
    "allow": ["mcp__story-tracker__search_stories", "mcp__story-tracker__get_story"],
    "ask": ["mcp__story-tracker__update_story_status"]
  }
}
```

Dữ liệu làm việc nằm ở `cp3-mcp/data/store.json` (tạo từ `shared/stories.json` ở lần chạy đầu). Muốn làm lại từ đầu: xoá thư mục `data/`.

## Kết nối vào Antigravity (Gemini)

1. `npm run antigravity -- mcp` (trong `labs/`) tạo `.agents/mcp_config.json` ở gốc repo. File đã có thì script không ghi đè mà in nội dung để bạn tự gộp.
2. Mở phiên `agy` mới ở gốc repo, gõ `/mcp` để xem `story-tracker` đã *connected*, rồi thử hai câu ở bước 3 phía trên.
3. Đổi `STORY_TRACKER_MODE` thành `readonly` trong file đó, mở phiên mới và thử ghi lại: **server** từ chối.

Luật quyền có dạng `mcp(story-tracker/get_story)`, đặt trong `~/.gemini/antigravity-cli/settings.json`. Mẫu đầy đủ ở trang học CP3, mục 5.

## Mở rộng (bước 5)

Thêm tool `list_open_questions(story_id)` (chỉ đọc) trả về `open_questions` của story. Viết mô tả theo mẫu của 3 tool có sẵn: **làm gì, khi nào dùng, trả về gì, lỗi thường gặp**. Chạy lại `npm run cp3:test`: ca `[mở rộng]` sẽ tự chạy khi tool tồn tại.
