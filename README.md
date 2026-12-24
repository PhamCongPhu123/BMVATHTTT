# AuthLab · Mật khẩu và xác thực đa yếu tố

Ứng dụng thực hành môn An toàn hệ thống thông tin. Hai tab đầu so sánh mật khẩu và phân tích số liệu thực nghiệm tại trình duyệt. Chúng không gửi mật khẩu mẫu hoặc số liệu lên máy chủ. Tab **Tài khoản & MFA** kết nối đến máy chủ Python để đăng ký, đăng nhập, liên kết Google Authenticator và xem lịch sử.

## Chạy trên Windows 10/11

Cần Python 3.12, mạng để tải thư viện lần đầu và Google Authenticator trên điện thoại. Nếu cửa sổ cũ đang chạy `http.server`, nhấn **Ctrl+C** ở cửa sổ đó để giải phóng cổng 8000.

Nếu đã tải dự án lần trước, mở PowerShell tại thư mục chứa README này và chạy

```powershell
git pull --ff-only origin main
.\start.cmd
```

Nếu chưa có dự án, chạy

```powershell
git clone https://github.com/PhamCongPhu123/BMVATHTTT.git
Set-Location BMVATHTTT
.\start.cmd
```

Tệp `start.cmd` tìm Python 3.12 trong thư mục cài mặc định của người dùng rồi thử `py` và `python`. Tệp tự tạo môi trường `.venv`, cài thư viện và chạy máy chủ. Giữ cửa sổ này mở và truy cập **http://127.0.0.1:8000**. Các lần sau chỉ cần nhấp đúp `start.cmd`. Dùng **Ctrl+C** để dừng.

Nếu chưa có Python, chạy `winget install -e --id Python.Python.3.12` rồi mở lại PowerShell. Nếu báo lỗi cổng 8000, hãy dừng máy chủ cũ trước.

**Quan trọng** — Mở trực tiếp HTML, dùng Live Server, lệnh `python -m http.server` hoặc chỉ đưa thư mục web lên Cloudflare Pages sẽ thiếu API tài khoản. Không dùng máy chủ tĩnh để chia sẻ thư mục dự án vì có thể lộ dữ liệu trong `instance`.

## Kịch bản thuyết trình 5 phút

1. **Yếu và mạnh** — Đối chiếu hai mẫu A và B. Thử nhập một chuỗi lặp dài để thấy độ dài chỉ là một yếu tố. Mở mục Argon2id để chỉ ra hai salt khác nhau của cùng một chuỗi công khai. Hai ví dụ lưu trữ này độc lập với A và B. Điểm số chỉ dựa trên các quy tắc đơn giản, không dự đoán thời gian tìm ra mật khẩu.
2. **Kết quả thực nghiệm** — Nếu có số liệu tổng hợp từ John the Ripper, chọn trạng thái và nhập số giây cho từng mẫu. Nhấn **So sánh kết quả** để trình chiếu biểu đồ. Thanh màu cam chỉ khoảng thời gian đã theo dõi tới khi dừng, không cho biết bao lâu mới tìm ra mật khẩu. Chỉ so sánh các lần đo trong cùng điều kiện. Nếu chưa có số liệu, để trống phần này. Trang không chạy John the Ripper và không tự tạo số liệu.
3. **Tài khoản & MFA → Đăng ký** — Tạo tên gồm 4–32 chữ cái Latin không dấu, chữ số hoặc gạch dưới. Chọn mật khẩu thử riêng, dài 15–128 ký tự. Tránh mẫu công khai, chuỗi lặp, từ phổ biến và tên tài khoản. Đăng nhập lần đầu để thấy mật khẩu đã đủ cho tài khoản chưa bật MFA.
4. **Tạm dừng chia sẻ màn hình.** Xác nhận mật khẩu rồi nhấn **Tạo mã QR để bật MFA**. Mở Google Authenticator trên điện thoại, nhấn **+ → Quét mã QR**. Nếu không quét được, nhập khóa thủ công theo thời gian. Điền mã 6 chữ số vào web và nhấn **Xác nhận bật MFA** trong vòng 5 phút. Kiểm tra trạng thái **Đã bật** trước khi tiếp tục trình chiếu. Không chụp, phát trực tiếp hoặc chia sẻ QR, khóa hay OTP.
5. **So sánh** — Đăng xuất và đăng nhập lại. Đúng mật khẩu chỉ đưa đến bước xác minh. Nhập sai mã để thấy bị chặn, sau đó đợi mã mới trên điện thoại và nhập khi đã che màn hình. Xem hai sự kiện trong lịch sử. Giải thích hai yếu tố là điều bạn biết và thiết bị bạn sở hữu.
6. **Kết thúc** — Có thể tắt MFA bằng mật khẩu và một mã mới trước khi xóa mục AuthLab trên điện thoại. Bản thực hành chưa có khôi phục khi mất thiết bị. Khi cần, tạo tài khoản thử khác.

Mã TOTP đổi mỗi 30 giây. Mỗi mã chỉ dùng một lần, kể cả mã kích hoạt. Nếu bị từ chối, bật đồng bộ thời gian tự động trên cả hai thiết bị và đợi mã mới. Sau nhiều lần thử, chờ một phút. Mã TOTP vẫn có thể bị lừa lấy qua trang giả mạo.

## Lưu và nhập số liệu

Dùng **Tải CSV** để lưu kết quả trước khi tải lại trang hoặc sửa mẫu. **Nhập CSV** nhận tệp tóm tắt UTF-8 tối đa 1 KB, không nhận nhật ký công cụ, mật khẩu hay bản băm.

- Dòng đầu ghi chính xác `sample,status,seconds`.
- Hai dòng tiếp theo lần lượt là A và B. Mỗi dòng có ba trường phân cách bằng dấu phẩy. Trường thứ hai là `found` (đã tìm thấy) hoặc `stopped` (chưa tìm thấy khi dừng). Trường cuối là số giây dương với tối đa 6 chữ số thập phân, dùng dấu chấm.
- CSV chỉ chứa nhãn A/B, trạng thái và thời gian. Kiểm tra thứ tự mẫu trước khi nhập. Sửa mật khẩu mẫu sẽ xóa kết quả hiện tại để tránh gán số liệu cũ cho mẫu mới.

## Chia sẻ tạm bằng Cloudflare Tunnel

Chỉ thực hiện nếu muốn người có đường dẫn truy cập cả API và đăng ký tài khoản thử. Máy chủ cần tiếp tục chạy. Với cloudflared đã cài đặt, mở PowerShell thứ hai và chạy

```powershell
cloudflared tunnel --url http://127.0.0.1:8000
```

Dùng địa chỉ HTTPS do Cloudflare cấp trong suốt phiên demo. Phiên trên địa chỉ này tách biệt với 127.0.0.1. Không cần Tunnel nếu chỉ quét QR bằng điện thoại. Nhấn **Ctrl+C** ở cửa sổ Tunnel khi trình bày xong.

## Linux và kiểm thử

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python app.py
```

Chạy kiểm thử với SQLite tạm, bao gồm giải mã ảnh QR, kiểm tra TOTP, giới hạn lượt thử và phân quyền. Trên Windows thay `.venv/bin/python` bằng `.venv\Scripts\python.exe`.

```sh
.venv/bin/python -m pip install -r requirements-test.txt
.venv/bin/python -m unittest -v
```

## Giới hạn và lưu trữ

- Flask và Waitress chỉ lắng nghe tại 127.0.0.1. Dùng cho lớp học nhỏ, tránh dữ liệu thật. SQLite tuần tự hóa các thao tác tài khoản. Toàn bộ lớp dùng chung giới hạn đăng ký và đăng nhập để bảo vệ máy demo.
- Mật khẩu gửi tới máy chủ khi đăng ký, đăng nhập và xác nhận thay đổi MFA. SQLite lưu bản băm Argon2id kèm salt riêng. Khóa TOTP được mã hóa bằng Fernet. Máy chủ tạo QR cục bộ.
- Thư mục `instance` chứa cơ sở dữ liệu và tệp khóa. Giữ kín cả hai, tránh đưa lên Git hoặc đồng bộ công khai. Ai đọc được cả hai có thể lấy khóa TOTP. Dữ liệu tồn tại sau khi khởi động lại. Lịch sử hiển thị 12 sự kiện mới nhất của tài khoản, dữ liệu cũ vẫn lưu trên máy.
- Phiên chờ OTP kéo dài 5 phút, phiên đăng nhập kéo dài 1 giờ. Đăng xuất thu hồi phiên hiện tại. Bật hoặc tắt MFA thu hồi các phiên khác. Không có chức năng gửi OTP qua SMS hoặc email.

Tham khảo [NIST SP 800-63B-4](https://pages.nist.gov/800-63-4/sp800-63b.html) và [RFC 6238](https://www.rfc-editor.org/rfc/rfc6238).
