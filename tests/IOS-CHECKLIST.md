# Kiểm tra iOS — bản video 1.3.0

Ngày: ___ | iOS: ___ | Locket: ___ | Shadowrocket: ___ | Commit/hash: ___

Người dùng báo bản trước hoạt động; chưa có mô tả riêng từng tính năng. **Bản 1.3.0 sau thu gọn chưa kiểm thử trên thiết bị.** Không điền PASS từ test Node hoặc từ UI Gold.

| Kiểm tra | Hiện tại | Tiêu chí |
| --- | --- | --- |
| Gỡ bản ảnh | PENDING | Chỉ bật Locket.module; gỡ LocketLocal, token, Host/CA backend cũ nếu không dùng nơi khác |
| Module/script | PENDING | Hai hook request/response đúng argument; script commit/hash đúng |
| MITM/TLS | PENDING | Chỉ hai hostname RevenueCat/Firebase; DIRECT, không wildcard/proxy/skip verification |
| Gold client | PENDING | UI có thể đổi, Gold đang active không bị sửa; không coi là giao dịch/quyền server |
| Cấu hình | PENDING | Đúng Firebase project/namespace; cờ khác và catalog gốc không bị module ép mở |
| Quay 60 giây | PENDING | Nội dung thử không nhạy cảm; đo thời lượng capture thực tế |
| Đếm ngược | PENDING | Ghi nhận có timer native không, có chạy/đúng lúc dừng và có reset không; không có timer riêng trong module |
| Âm thanh | PENDING | Quyền microphone được cấp, clip có audio track và nghe được khi phát lại |
| Gửi/phát lại | PENDING | Server nhận clip, phát lại đủ duration và audio; timer không phải bằng chứng gửi thành công |
| Lỗi | PENDING | JSON lỗi/HTTP lỗi giữ nguyên; app/host không crash |
| Đích mạng | PENDING | Quan sát metadata, không capture payload; không còn đích backend ảnh do module |
| Kết thúc | PENDING | Tắt/chuyển cấu hình trước khi dùng app khác; không đăng nhập ngân hàng để thử MITM |

Lab 1.0.1 chỉ mô phỏng trạng thái đăng ký và video60/audio. Khi kiểm tra riêng, dùng cấu hình khác với MITM locket-lab.test, dữ liệu tổng hợp; 11 fixture, invalid-json, HTTP 503 và disconnect theo LAB.md. Kết quả lab không chứng minh camera, timer, microphone hoặc server Locket.

Báo PASS/FAIL cùng mô tả tổng hợp và version. Không ghi serial, Apple ID, user ID, token/cookie, media hoặc log đầy đủ. Nếu TLS/chữ ký fail, dừng; không bypass để ép chạy.
