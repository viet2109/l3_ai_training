# Báo cáo eval agent (CP4 Phần D · 🟡 nên làm)

Lệnh: `npm run cp4:eval` · seed ___ · k = ___ · số task = ___

| Agent | Đạt mỗi lần (p) | pass@k | pass^k | Token TB |
|---|:---:|:---:|:---:|:---:|
| v1 | | | | |
| v2 | | | | |

**1. Vì sao pass@k của v1 cao mà người dùng vẫn than phiền?** *(2 dòng)*

**2. Lớp lỗi nhiều nhất của v1:** ___ · transcript đã đọc: ___ · sẽ sửa ở **prompt / tool / harness** vì: ___

**3. Độ dao động** (chạy ≥ 3 seed khác nhau):

| Seed | v1 pass^k | v2 pass^k |
|---|:---:|:---:|
| | | |
| | | |
| | | |

Kết luận: với cỡ mẫu này, có dám nói v2 tốt hơn v1 không? Cần thêm gì?

**4. Quyết định phát hành:** ngưỡng pass^k = ___ · v2 **phát hành / không phát hành** vì ___

**5. Áp dụng cho mock project:** 3–5 task · mỗi task tiêu chí đạt là gì · grader nào (code / model / người) · chạy mấy lần.
