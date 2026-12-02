# Changelog

## 1.1.0 — 2026-12-02

- Theo yêu cầu mới, thêm `Locket.module` và `scripts/locket-client.js` để can thiệp response phía client trên endpoint thật, thay vì chỉ lab.
- Giữ bản giả lập ban đầu ở `LocketLab.module`, hướng dẫn cũ ở `LAB.md` và giữ script lab 1.0.0.
- Lọc RevenueCat theo User-Agent nhận diện Locket; Firebase chỉ đúng project/namespace; không sửa body HTTP lỗi hoặc schema không nhận diện.
- Chèn Gold nếu chưa active, nới cờ duration video lên 60 giây, bật cờ audio, giữ metadata/bitrate và Gold active hiện có.
- Bỏ YouTube/AI/backend/asset, không có xử lý hoặc chuyển ảnh. Không bypass chữ ký, TLS verification hoặc quyền microphone iOS.
- Người dùng đã chọn cho phép MITM hai hostname dùng chung trong cấu hình thử riêng, tắt khi dùng app khác; không đảm bảo cô lập TLS theo app.
- Thêm kiểm thử guard/header/JSON, hướng dẫn pin script về commit riêng và SHA-256. Chưa xác minh hoạt động trên iPhone.

## 1.0.0 — 2026-12-02

- Tạo module Shadowrocket dùng script cục bộ cố định tên phiên bản, DIRECT và MITM duy nhất `locket-lab.test`.
- Tạo response hook ES5: guard phạm vi, schema sandbox, timestamp, xử lý lỗi và kết quả mô phỏng tách client/server.
- Thêm 11 trạng thái đăng ký tổng hợp cùng JSON hỏng, HTTP 503 và ngắt kết nối.
- Thêm HTTPS fixture server, cấu hình CA/leaf certificate cục bộ, bộ kiểm thử bảo mật và SHA-256 integrity manifest.
- Viết hướng dẫn GitHub/Raw URL theo commit SHA, nhập module, kiểm tra iOS và gỡ CA.
- Chưa xác minh Shadowrocket/iOS trên thiết bị; không tuyên bố mở Gold hoặc hỗ trợ tính năng Locket thật.
