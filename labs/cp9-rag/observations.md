# CP9 · Quan sát của tôi

> Điền sau khi chạy lab. Mỗi ô 1–2 dòng là đủ, ghi **số liệu thật** bạn thấy.

## 1. Ba câu hỏi `ask`

| Câu hỏi | Chunk hạng 1 | Điểm chuẩn hoá | Trả lời hay abstain? | Đúng không? |
|---|---|---|---|---|
| Link đặt lại mật khẩu có hiệu lực bao lâu? | | | | |
| Nhập sai mật khẩu mấy lần thì bị khoá? | | | | |
| Công ty có hỗ trợ đăng nhập bằng vân tay không? | | | | |

## 2. Đổi `--k` và `--min-score`

| Lệnh | recall@k | precision@k | MRR | Abstain đúng | Abstain nhầm |
|---|---|---|---|---|---|
| `cp9:eval` (k=3, ngưỡng 0.22) | | | | | |
| `cp9:eval -- --k 1` | | | | | |
| `cp9:eval -- --k 5` | | | | | |
| `cp9:eval -- --min-score 0.3` | | | | | |
| `cp9:eval -- --min-score 0.15` | | | | | |

- k lớn hơn thì precision thay đổi thế nào? Đưa nhiều chunk hơn cho model có hại gì (gợi ý: chi phí, nhiễu, van-chuyen#4)?
- Ngưỡng cao quá thì sao? Thấp quá thì sao? Với một trợ lý chăm sóc khách hàng, bạn chọn lỗi nào ít tệ hơn: **trả lời bừa** hay **từ chối nhầm**? Vì sao?

## 3. Hai câu hỏi tôi thêm vào `eval-set.json`

| Câu hỏi | Có đáp án? | Chunk đúng | Kết quả eval |
|---|---|---|---|
| | có | | |
| | không | | |

Ngưỡng 0.22 có còn tách đúng hai nhóm không?

## 4. Câu "Quên pass thì phải làm gì?"

Vì sao trượt? Nêu 1 cách sửa (gợi ý: embedding / hybrid / viết lại câu hỏi / bổ sung từ đồng nghĩa vào tài liệu).

## 5. (Tuỳ chọn) `--backend claude`

Câu trả lời của model có trích dẫn đúng chunk không? Có câu nào không có nguồn không?
