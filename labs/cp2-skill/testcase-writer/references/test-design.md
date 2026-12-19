# Chọn kỹ thuật thiết kế test

Đọc file này khi cần quyết định nên sinh những case nào cho một AC. Chọn theo **loại AC**:

| Loại AC | Kỹ thuật | Case tối thiểu |
|---|---|---|
| Có khoảng giá trị (độ dài, dung lượng, số tiền, số lần) | **Giá trị biên** (boundary value) | Đúng biên, ngay dưới biên, ngay trên biên |
| Có nhiều nhóm input xử lý giống nhau | **Phân vùng tương đương** | 1 case cho mỗi vùng hợp lệ + 1 case cho mỗi vùng không hợp lệ |
| Kết quả phụ thuộc tổ hợp điều kiện | **Bảng quyết định** | 1 case cho mỗi cột (tổ hợp) có kết quả khác nhau |
| Có trạng thái và chuyển trạng thái (link dùng 1 lần, đơn hàng) | **Chuyển trạng thái** | Mỗi chuyển hợp lệ + ít nhất 1 chuyển không hợp lệ |
| Liên quan xác thực, phân quyền, dữ liệu nhạy cảm | **Case security** | Lộ thông tin qua thông báo lỗi, truy cập dữ liệu người khác, dùng lại token/link |

## Ví dụ ngắn

**AC:** "Ảnh JPG hoặc PNG tối đa 2 MB thì được nhận."
- Phân vùng: JPG hợp lệ, PNG hợp lệ, PDF (không hợp lệ).
- Biên: đúng 2 MB (nhận), 2,1 MB (từ chối).

**AC:** "Link đặt lại chỉ dùng được 1 lần."
- Chuyển trạng thái: chưa dùng → đã dùng (hợp lệ); đã dùng → dùng lại (bị từ chối: case negative).

## Viết kết quả mong đợi quan sát được

| ❌ Mơ hồ | ✅ Quan sát được |
|---|---|
| "Hệ thống hoạt động bình thường" | "Hiển thị \"Link đã hết hiệu lực\"; không cho đặt mật khẩu mới" |
| "Đăng nhập thành công" | "Chuyển tới trang \"Đơn hàng của tôi\" của tài khoản an.nguyen@example.com" |

Không thêm con số mà story không nêu (ví dụ "khoá sau 5 lần"): đưa vào `open_questions`.
