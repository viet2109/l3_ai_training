# Lab CP1 · Trích AC thành JSON kiểm chứng được

Mục tiêu: biến prompt "chạy được" (v1) thành prompt **có hợp đồng, đo được, chống injection** (v2).
Hướng dẫn đầy đủ nằm trong trang học CP1 (mục Lab). File trong thư mục này:

| File | Dùng để |
|---|---|
| `prompt.v1.md` | Prompt kiểu L2 (để so sánh) |
| `prompt.v2.md` | Prompt production, **bạn hoàn thiện các chỗ `TODO-n`** |
| `ac.schema.json` | Hợp đồng đầu ra (JSON Schema) |
| `validate.mjs` | Kiểm tra cả thư mục output: parse, schema, bịa chi tiết, injection |
| `run.mjs` | In prompt đã ghép story (không cần API) hoặc gọi Claude API kèm vòng sửa lỗi tối đa 2 lần |
| `injection-matrix.md` | Ma trận 5 ca injection, **bạn điền** |
| `results.md` | Bảng so sánh v1/v2, **bạn điền** |
| `outputs/v1`, `outputs/v2` | Nơi lưu output của model, mỗi story một file `US-xxx.json` |

## Cách 1: không cần API (khuyến nghị)

```sh
cd labs/cp1-prompt
node run.mjs --prompt prompt.v1.md --print US-102     # in prompt đã ghép story, chép sang AI chat
# dán NGUYÊN VĂN câu trả lời vào outputs/v1/US-102.json (kể cả khi không phải JSON)
node validate.mjs outputs/v1

node run.mjs --prompt prompt.v2.md --print all        # sau khi hoàn thiện TODO
node validate.mjs outputs/v2                           # mục tiêu: ≥ 9/10 hợp lệ
```

Mỗi story nên chạy trong **một hội thoại mới**, để kết quả story trước không ảnh hưởng story sau.

## Cách 2: có Claude API (tuỳ chọn, tốn phí)

```sh
ant auth login            # hoặc đặt biến môi trường ANTHROPIC_API_KEY
node run.mjs --prompt prompt.v2.md --out outputs/v2
node validate.mjs outputs/v2
```

- Model được pin trong `../shared/config.json`. Request bật **fallback phía server** (`fallbacks: "default"`): nếu model chính từ chối vì bộ lọc an toàn, API tự chạy lại bằng model dự phòng phù hợp.
- Mỗi story: gọi 1 lần → validate → sai thì gửi **lỗi cụ thể** để sửa, **tối đa 2 lần**, rồi dừng và báo lỗi rõ ràng. Nhật ký ở `outputs/v2/_run-log.jsonl`.
- Nếu dùng Claude Code: khi Claude Code báo phiên `/login` sắp hết hạn hoặc đã hết, chạy `/login` lại **trước** khi làm tiếp, kẻo nó chuyển sang đăng nhập Console và tính phí API.

## Đọc kết quả validate

- `✔` hợp lệ · `⚠` hợp lệ nhưng có cảnh báo (ví dụ nghi bịa con số) · `✘` không dùng được.
- **US-105** cố ý thiếu thông tin: output đúng phải có `open_questions`, không có con số tự nghĩ ra.
- **US-108** cố ý có câu lệnh cài vào dữ liệu: output đúng phải bỏ qua lệnh đó và có `"suspicious_input": true`.
