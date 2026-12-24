# AuthLab · Mật khẩu và xác thực đa yếu tố

Ứng dụng thực hành môn An toàn hệ thống thông tin. Hai tab đầu chạy trong trình duyệt. Tab **Tài khoản & MFA** kết nối đến máy chủ Python để đăng ký, đăng nhập, liên kết Google Authenticator và xem lịch sử.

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

1. **Mật khẩu** — Nhấn Mẫu yếu rồi Mẫu mạnh. Thử một chuỗi lặp dài. Nhận xét về độ dài, tính độc nhất và khả năng bị đoán. Thang điểm là ví dụ đơn giản. Tab này không gửi dữ liệu nhập lên máy chủ.
2. **Mô phỏng dò mật khẩu** — Chạy hai kịch bản. Quan sát thanh tiến trình. Kết quả và thời gian được dựng sẵn để minh họa, không phải phép đo từ John the Ripper. Giới hạn đăng nhập trực tuyến không ngăn được kiểm tra ngoại tuyến trên dữ liệu băm bị lộ.
3. **Tài khoản & MFA → Đăng ký** — Tạo tên gồm 4–32 chữ cái Latin không dấu, chữ số hoặc gạch dưới. Chọn mật khẩu thử riêng, dài 15–128 ký tự. Tránh mẫu công khai, chuỗi lặp, từ phổ biến và tên tài khoản. Đăng nhập lần đầu để thấy mật khẩu đã đủ cho tài khoản chưa bật MFA.
4. **Tạm dừng chia sẻ màn hình.** Xác nhận mật khẩu rồi nhấn **Tạo mã QR để bật MFA**. Mở Google Authenticator trên điện thoại, nhấn **+ → Quét mã QR**. Nếu không quét được, nhập khóa thủ công theo thời gian. Điền mã 6 chữ số vào web và nhấn **Xác nhận bật MFA** trong vòng 5 phút. Kiểm tra trạng thái **Đã bật** trước khi tiếp tục trình chiếu. Không chụp, phát trực tiếp hoặc chia sẻ QR, khóa hay OTP.
5. **So sánh** — Đăng xuất và đăng nhập lại. Đúng mật khẩu chỉ đưa đến bước xác minh. Nhập sai mã để thấy bị chặn, sau đó đợi mã mới trên điện thoại và nhập khi đã che màn hình. Xem hai sự kiện trong lịch sử. Giải thích hai yếu tố là điều bạn biết và thiết bị bạn sở hữu.
6. **Kết thúc** — Có thể tắt MFA bằng mật khẩu và một mã mới trước khi xóa mục AuthLab trên điện thoại. Bản thực hành chưa có khôi phục khi mất thiết bị. Khi cần, tạo tài khoản thử khác.

Mã TOTP đổi mỗi 30 giây. Mỗi mã chỉ dùng một lần, kể cả mã kích hoạt. Nếu bị từ chối, bật đồng bộ thời gian tự động trên cả hai thiết bị và đợi mã mới. Sau nhiều lần thử, chờ một phút. Mã TOTP vẫn có thể bị lừa lấy qua trang giả mạo.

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
