# Lab CP5 · Fan-out, hợp đồng và hợp nhất

Mô phỏng (không tốn API) một coordinator giao việc cho 3 worker song song và một integrator hợp nhất.

| File | Dùng để |
|---|---|
| `briefs/*.md` | 3 phiếu giao việc đủ 7 phần: Mục tiêu · Phạm vi & ngoài phạm vi · Input · Tool được phép · Định dạng đầu ra · Ngân sách · Điều kiện dừng |
| `workers.mjs` | Worker giả lập, có hành vi dàn dựng (sai hợp đồng, cố giao việc tiếp, khẳng định không nguồn, case trùng) |
| `run.mjs` | Coordinator + integrator: kiểm brief, fan-out có giới hạn, retry ≤ 1 với brief chỉnh lại, gộp/bỏ trùng, decision log |
| `out/` | `US-xxx.integrated.json`, `decision-log.md` |

```sh
cd labs
npm run cp5 -- --story US-102
```

Thử thay đổi để hiểu cơ chế:
- Xoá mục `## Điều kiện dừng` trong một brief → coordinator **từ chối giao việc**.
- Trong `run.mjs`, đổi `WORKER_RETRY` thành `0` → worker `positive` hỏng hẳn: kết quả bị gắn nhãn thiếu phần việc, validator báo thiếu case positive, trạng thái `needs_review` thay vì `done` (không "giả vờ" đủ).
- Chạy `--story US-103` (không có điểm chưa rõ) → decision log chỉ còn quyết định bỏ trùng.

Phần B (thật): 2 worktree + 2 phiên agent song song trên mock project, xem hướng dẫn trong trang CP5.
