# Quan sát Lab CP6

> Chạy từng lệnh rồi điền. Với mỗi lệnh: **trạng thái cuối**, **cơ chế nào kích hoạt**, và **dòng log làm bằng chứng** (copy nguyên dòng có `[t=…]`).
> Mentor sẽ hỏi "vì sao" chứ không hỏi "là gì": viết bằng lời của bạn.

## 1. Kịch bản chuẩn · `npm run cp6 -- --story US-102`

- Trạng thái cuối:
- Router chọn nhánh nào, confidence bao nhiêu, theo bảng ngưỡng thì đi đâu?
- Lead tạo mấy worker? Vì sao có worker bảo mật (gợi ý: đọc AC2)?
- Bảng điểm: vòng 1 = …, vòng 2 = … Góp ý nào được gửi cho worker nào? Vì sao worker bảo mật **không** bị gọi lại ở vòng 2?
- Dòng log bằng chứng:

## 2. Worker timeout · `npm run cp6 -- --story US-102 --inject timeout`

- Trạng thái cuối:
- Retry: mấy lần, mỗi lần chờ bao lâu, công thức backoff + jitter ra sao?
- Circuit breaker: chuyển closed → OPEN lúc nào, vì sao? HALF_OPEN lúc nào? Lời gọi thử ra sao?
- Vì sao ở vòng 2, worker bảo mật **không** làm cả vòng phải chờ 8s?
- Điểm vòng 2 là 0,95 ≥ ngưỡng 0,85, vì sao kết quả vẫn **không** phải `done`?
- Dòng log bằng chứng:

## 3. Hết ngân sách · `npm run cp6 -- --story US-102 --budget-steps 5`

- Trạng thái cuối:
- 4 bước đầu đã dùng cho việc gì? Vòng 2 cần bao nhiêu bước?
- Vì sao orchestrator dừng **trước** vòng 2 thay vì chạy được phần nào hay phần đó?
- Bản được trả về là vòng nào, kèm những nhãn gì?
- Dòng log bằng chứng:

## 4. Ngưỡng quá cao · `npm run cp6 -- --story US-104 --threshold 0.95`

- Trạng thái cuối:
- Điểm từng vòng? Bản được trả về là vòng nào, vì sao **không** phải vòng cuối?
- Điều kiện dừng nào kích hoạt? (chạy thêm `--max-rounds 5` để tách "không cải thiện" khỏi "đủ số vòng")
- Vì sao thêm vòng không sửa được con số "200.000"? Ai phải xử lý, bằng cách nào?
- Dòng log bằng chứng:

## Rút ra cho mock project (3 dòng)

1.
2.
3.
