# Kết quả bản video 1.3.0

Ngày 03/12/2026. Nguồn sau thu gọn: giữ Gold client, video60/audio; không còn triển khai/backend/model ảnh. Lab 1.0.1 chỉ có video60/audio.

## Phạm vi kiểm tra tự động

Toàn bộ **124/124 test PASS**, không skip. Lần đầu trong sandbox có 108 PASS/1 FAIL vì listen EPERM; chạy lại HTTPS với quyền loopback đạt 17/17, rồi chạy toàn bộ đạt 124/124.

Script đã kiểm tra cú pháp; SHA-256 và tập file được xác minh trên gói phát hành sạch. Workspace giữ nguyên file cá nhân `CHANGELOG 2.md` không thuộc release; verifier nghiêm ngặt ở workspace sẽ báo file thừa. Không bỏ qua file này bằng cách nới verifier hoặc tự sửa baseline để che sai khác.

- Fixture đăng ký tổng hợp, Gold active/lifetime, expiry, trial/grace, client/server từ chối độc lập.
- Cờ duration 60 và audio, giữ bitrate/catalog/gate không liên quan; chế độ ảnh cũ và endpoint ảnh bị bỏ qua trước khi đọc body.
- URL/method/UA/project guard, JSON lỗi/quá lớn, HTTP lỗi, prototype property, cache validator, không đọc/ghi/xuất credential; callback một lần.
- Bẫy API mạng/storage/log, source ES5 không có dynamic execution; module hai hostname chính xác và source pin/hash.
- HTTPS lab loopback, CA không tin cậy/hostname sai, disconnect và integrity phát hiện sửa/thiếu/thêm/symlink.

Không gọi Locket/RevenueCat/Firebase thật hoặc thực thi mã nguồn tham khảo. Bằng chứng model/backend cũ không được dùng để khẳng định bản video hiện tại.

## Mức xác minh thiết bị

Người dùng báo bản trước hoạt động, chưa phân tách các chức năng. Bản 1.3.0 còn PENDING: parser/hook/TLS trên iPhone, quay 60 giây, audio track, gửi/phát lại và đếm ngược. Không có cờ countdown đã xác minh trong file cấu hình tham khảo đã đọc; không thêm khóa đoán hoặc UI riêng.

Test Node không kiểm toán toàn bộ iOS/Shadowrocket hoặc lưu lượng mạng thật, không chứng minh quyền Gold server. Điền riêng từng mục trong [IOS-CHECKLIST.md](IOS-CHECKLIST.md).
