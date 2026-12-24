# AuthLab — Mật khẩu và xác thực đa yếu tố

Mở web/index.html trực tiếp bằng trình duyệt hoặc chạy từ thư mục gốc với Python 3.

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory web
```

## Kịch bản thuyết trình 3 phút

1. Mở **Lý thuyết**. Nêu sự khác biệt giữa mật khẩu dài, duy nhất và việc có thêm yếu tố xác thực độc lập.
2. Chọn **Mẫu yếu** rồi **Mẫu mạnh**. Thử nhập một chuỗi dài chỉ gồm một chữ lặp lại. Độ dài chưa đủ để bảo đảm tính khó đoán. Điểm chỉ là minh họa, các mẫu công khai không dùng cho tài khoản thật.
3. Mở **Mô phỏng dò mật khẩu**, chạy lần lượt hai kịch bản. Giải thích rằng kiểm tra ngoại tuyến diễn ra trên dữ liệu băm đã có. Giới hạn số lần đăng nhập trên web không ngăn được việc này. Kết quả là dữ liệu minh họa định sẵn, không phải phép đo bằng John the Ripper.
4. Mở **Xác thực MFA**. Giả định mật khẩu đã lộ. Tắt MFA và thử đăng nhập, sau đó bật MFA và để trống mã. Nhập mã đang hiện rồi thử lại mã cũ. Minh họa này chạy hoàn toàn tại trình duyệt, không có tài khoản, phiên đăng nhập hay dịch vụ OTP thật.

Tham khảo [NIST SP 800-63B-4](https://pages.nist.gov/800-63-4/sp800-63b.html).
