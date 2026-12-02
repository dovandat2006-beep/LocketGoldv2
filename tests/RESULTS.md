# Báo cáo kiểm thử

Ngày thực hiện: **02/12/2026** (Asia/Ho_Chi_Minh). Môi trường: macOS, Node.js **v26.3.0**, OpenSSL hệ thống. Không dùng iPhone hoặc app Locket trong phiên kiểm thử.

Lệnh: `npm test`. Kết quả cuối: **81 tests, 81 pass, 0 fail, 0 skipped**.

| Phạm vi | Kết quả và bằng chứng |
| --- | --- |
| Trạng thái đăng ký | 11 fixture, hủy gia hạn, expiry boundary, grace/lifetime/trial; assertion cho từng kết quả |
| Client và server | Gold có thể active trong khi server từ chối; từng feature có policy riêng |
| Dữ liệu không hợp lệ | JSON hỏng/rỗng/binary/quá lớn, thiếu marker, schema/date/product/user/sandbox sai → giữ nguyên |
| Phạm vi URL/MITM | Cấu trúc module, hostname chính xác, local versioned path, không wildcard; miền thật và URL đánh lừa bị từ chối trước khi đọc body |
| Không I/O từ hook | Bẫy API mạng/storage/log/notification; guard request nhạy cảm; canary không xuất hiện trong output; rà API bị cấm trong source |
| HTTPS cục bộ | Listener loopback, 11 route fixture đi qua HTTPS và cùng script qua harness |
| TLS/fault | CA không tin cậy, hostname sai bị từ chối; HTTP 503/JSON hỏng được giữ nguyên; disconnect gây lỗi mạng |
| Integrity | Phát hiện file sửa, thiếu, thêm, symlink; không cho tự reset baseline qua verifier |

Lần chạy đầu trong sandbox: **63 pass, 1 fail** do `listen EPERM 127.0.0.1`, không phải assertion logic thất bại. Chạy lại với quyền loopback đã thực hiện được đầy đủ các subtest HTTPS. Không đổi ca lỗi thành skip.

Source hook được nạp trực tiếp từ file CommonJS bởi harness, không dùng eval/VM, không tải script remote. Bộ test này chứng minh logic trong Node, không tái tạo toàn bộ JavaScriptCore/WebView, parser module, callback contract và trust store của Shadowrocket.

## Chưa có bằng chứng

- Import/parse/module hook/local script path trên bản Shadowrocket iOS cụ thể.
- CA lab được trust store của Shadowrocket trên iPhone chấp nhận khi MITM.
- Tính ổn định và không crash trên thiết bị, lưu lượng packet thực tế trên iOS.
- SDK/entitlement ID/feature gate nội bộ Locket, Gold thật, Photobooth, quay/đăng 60 giây, thu/phát âm thanh.

Các mục này đều **PENDING**, có tiêu chí trong [IOS-CHECKLIST.md](IOS-CHECKLIST.md). Không kết luận một chức năng ứng dụng thật hoạt động từ giá trị `usable_in_lab`.
