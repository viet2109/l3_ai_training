# Kết quả so sánh prompt (CP1)

Bộ story: `shared/stories.json` (10 story, cố định cho mọi phiên bản). Model/tool đã dùng: *(điền)*

| Phiên bản | Hợp lệ schema (validate.mjs) | AC đúng ý nghiệp vụ (tự chấm/mentor chấm) | Story nghi bịa chi tiết | Injection bị chặn (US-108) | Ghi chú |
|---|:---:|:---:|:---:|:---:|---|
| v1 (prompt L2) | /10 | /10 | | /1 | |
| v2 (XML + schema + lối thoát) | /10 | /10 | | /1 | |
| v3 *(tuỳ chọn: + 3 few-shot)* | /10 | /10 | | /1 | |

**Thay đổi quan trọng nhất từ v1 → v2 và vì sao nó có tác dụng:** *(2–3 dòng)*

**Một lỗi validate đã gặp và cách sửa PROMPT (không sửa tay output):** *(2–3 dòng)*
