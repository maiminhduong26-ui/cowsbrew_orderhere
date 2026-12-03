# COWS — Kết nối tiếp nhận đơn hàng

## Hệ thống sẽ hoạt động như thế nào
1. Khách chọn sản phẩm, nhập thông tin và chọn ngày nhận (sớm nhất sau 2 ngày).
2. Website gửi mã sản phẩm + số lượng tới Apps Script.
3. Apps Script kiểm tra lại giá và trạng thái sản phẩm trong tab **Products** (không tin giá do trình duyệt gửi lên).
4. Đơn được lưu vào tab **Orders**, đồng thời gửi email thông báo tới **moobrewcows@gmail.com**.
5. Mỗi đơn lưu snapshot tên, đơn giá và thành tiền tại thời điểm đặt. Khi đổi tên/giá sản phẩm về sau, đơn cũ không thay đổi.

## Thiết lập Google Sheets (cần thao tác một lần bằng tài khoản Google của COWS)
Google Drive connector hiện không khả dụng trong ChatGPT, nên tôi chưa thể tạo trực tiếp file trong tài khoản Google của bạn. Mã backend đã được chuẩn bị trong `Code.gs`; khi bạn triển khai, Google Apps Script sẽ tự tạo Google Sheets.

1. Mở [Google Apps Script](https://script.google.com/) bằng tài khoản Google bạn muốn sở hữu dữ liệu.
2. Chọn **New project**, xóa nội dung mặc định và dán toàn bộ nội dung file `Code.gs` trong thư mục `backend`.
3. Chọn hàm **setupCowsOrders** rồi bấm **Run**. Chấp thuận quyền truy cập Google Sheets và gửi email. Mở **Execution log** để lấy đường dẫn Google Sheets vừa tạo.
4. Chọn **Deploy → New deployment → Web app**.
5. Chọn **Execute as: Me** và **Who has access: Anyone**, sau đó Deploy. Chấp thuận quyền nếu Google yêu cầu.
6. Sao chép URL Web app kết thúc bằng `/exec`.
7. Mở `index.html` trong GitHub, tìm `const ORDER_ENDPOINT=""` và dán URL vào giữa hai dấu ngoặc kép. Commit thay đổi. Sau khi GitHub Pages cập nhật, hãy gửi một đơn thử nghiệm để kiểm tra cả tab Orders và email.

## Quản lý sản phẩm
- Tab **Products** là danh mục chuẩn để backend xác thực ID, tên và giá.
- Khi đổi giá/tên, cập nhật tab Products và phần `PRODUCTS` trong `index.html` cho đồng nhất giao diện.
- Giữ nguyên Product ID (`p1`, `p2`, `p3`) khi chỉ đổi tên/giá. Không sửa/xóa các dòng đơn cũ trong Orders.
- Muốn ngừng bán, đổi cột **Đang bán** thành FALSE. Backend sẽ từ chối sản phẩm đó.

## Lưu ý
- Đây là luồng tiếp nhận đơn và email thông báo, **không phải cổng thanh toán trực tuyến**. COD/chuyển khoản cần được COWS xác nhận thủ công với khách.
- Web app công khai có thể bị spam. Trước khi chạy quảng cáo lớn, nên bổ sung CAPTCHA/giới hạn tần suất và theo dõi quota Apps Script.
