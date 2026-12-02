# Changelog

## 1.0.0 — 2026-12-02

- Tạo module Shadowrocket dùng script cục bộ cố định tên phiên bản, DIRECT và MITM duy nhất `locket-lab.test`.
- Tạo response hook ES5: guard phạm vi, schema sandbox, timestamp, xử lý lỗi và kết quả mô phỏng tách client/server.
- Thêm 11 trạng thái đăng ký tổng hợp cùng JSON hỏng, HTTP 503 và ngắt kết nối.
- Thêm HTTPS fixture server, cấu hình CA/leaf certificate cục bộ, bộ kiểm thử bảo mật và SHA-256 integrity manifest.
- Viết hướng dẫn GitHub/Raw URL theo commit SHA, nhập module, kiểm tra iOS và gỡ CA.
- Chưa xác minh Shadowrocket/iOS trên thiết bị; không tuyên bố mở Gold hoặc hỗ trợ tính năng Locket thật.
