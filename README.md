# L3+ Companion

Site học + thực hành đi kèm lộ trình chính thức L3+ (CP1 → CP9): **Prompting → Skill → Tool Calling/MCP → Agent → Multi-agent → Orchestrator → Workflow → Harness → RAG**. Mỗi checkpoint có phân tầng 🔴 bắt buộc / 🟡 nên biết / 🟢 mở rộng, sơ đồ, ví dụ, lab chạy local, trắc nghiệm và câu hỏi phỏng vấn theo khung 5 ý.

> Site này **bổ trợ**, không thay thế roadmap/checklist chính thức. Khi hai nguồn khác nhau, theo roadmap chính thức.

## Xem site

| Cách | Lệnh | Khi nào dùng |
|---|---|---|
| Server local | `node tools/serve.mjs` → http://localhost:5173 | Đang sửa nội dung |
| Một file offline | `node tools/build-single.mjs` → mở `dist/l3-companion.html` bằng trình duyệt | Gửi cho người khác, không cần mạng |
| GitHub Pages | Settings → Pages → Deploy from branch → `main` / root | Chia sẻ qua link (repo **private** nếu chỉ dùng nội bộ nhóm) |

Icon [Lucide](https://lucide.dev) và font Be Vietnam Pro nằm sẵn trong repo (giấy phép: [assets/LICENSES.md](assets/LICENSES.md)), xem offline được.

Không cần build, không cần `npm install` cho site. Tiến độ (checklist, điểm quiz, checkpoint đã xác nhận) lưu trong `localStorage` của trình duyệt; trang **Tiến độ** có nút xuất/nhập JSON để chuyển máy.

## Lab

```sh
cd labs
npm install
npm run check
```

Mặc định chạy offline với model giả lập, không cần API key. Chi tiết: [labs/README.md](labs/README.md).

## Cấu trúc

```
index.html, assets/        Ứng dụng (HTML + CSS + JS thuần, hash routing)
content/site.json          Menu, module, mốc thời gian
content/modules/cpN-*.md   Nội dung 9 checkpoint
content/quizzes/cpN.json   Trắc nghiệm + câu hỏi phỏng vấn
content/pages/*.md         Lộ trình, Tuần 0, mock project, gateway, mentor kit, thuật ngữ, tài nguyên
labs/                      Lab chạy local (Node ≥ 20)
tools/                     serve, build-single, check-content, diagrams, icons
```

## Sửa nội dung

1. Sửa file Markdown/JSON trong `content/`.
2. `node tools/check-content.mjs`: kiểm tra container `:::` đóng đủ, ảnh/link nội bộ đúng, quiz hợp lệ.
3. Sơ đồ SVG sinh từ `tools/diagrams.mjs` (`node tools/diagrams.mjs`), không sửa tay file trong `assets/img/`. Màu lấy từ biến CSS nên tự đổi theo giao diện sáng/tối.
4. Emoji trong Markdown (🔴 📖 🛠️ ✅…) được đổi thành icon Lucide khi hiển thị. Muốn thêm emoji hoặc icon mới: sửa bảng trong `tools/icons.mjs` rồi sinh lại (cách chạy ghi ở đầu file).

## Quy tắc

- Không đưa dữ liệu, tài liệu, mã nguồn công ty vào license AI cá nhân. Lab chỉ dùng dữ liệu giả lập ("ShopMini").
- Không commit secret: `.gitignore` đã chặn `.env`, `out/`, `traces/`.
- Không đưa tên người, danh sách nhóm hay thông tin nội bộ vào site.
