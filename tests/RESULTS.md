# Báo cáo kiểm thử

## Bản client 1.1.0 và hồi quy lab

Môi trường: macOS, Node.js v26.3.0, OpenSSL hệ thống. Lệnh: `npm test` với quyền mở loopback. **Bản module đã pin script: 120 tests, 120 pass, 0 fail, 0 skipped** (39 ca client mới và 81 ca hồi quy).

- Test client dùng response/header tổng hợp; kiểm tra Gold client, giữ Gold active/lifetime, không xóa metadata/sản phẩm khác, giới hạn 60 và cờ audio.
- Kiểm tra URL/phương thức/mode hook/UA, không đọc body app khác, validator đúng từng API, giữ header xác thực, JSON/schema lỗi/quá lớn, prototype property và callback đúng một lần.
- Kiểm tra module chỉ có hai MITM hostname, không wildcard/YouTube/backend, script local có phiên bản hoặc Raw URL thuộc repo cá nhân và commit đầy đủ; comment digest phải khớp source.
- API mạng/storage/log/notification bị đặt bẫy. Không gọi RevenueCat/Firebase/Locket thật, không chạy mã tham khảo. HTTPS integration vẫn chỉ dành cho server lab loopback.
- User-Agent là selector có thể giả được; PASS không chứng minh cô lập TLS theo app. Người dùng đã chấp nhận hostname chung trên cấu hình thử riêng và tắt khi dùng app khác.

Chưa có kết quả trên iPhone: loader, argument, parser, TLS, chữ ký SDK, Gold UI, quay/upload/playback 60 giây hoặc âm thanh đều PENDING. Photobooth/backend ghép ảnh không triển khai; không có bằng chứng Gold server/giao dịch thật.

## Bản lab 1.0.0 trước đó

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
