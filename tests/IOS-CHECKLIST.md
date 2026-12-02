# Kiểm tra iOS/Shadowrocket — chưa thực hiện

Ngày: ___ | iPhone: ___ | iOS: ___ | Shadowrocket version/build: ___

Commit nguồn: ___ | SHA-256 script cài đặt: ___ | Kết luận: **PENDING**

Không ghi serial, Apple ID, tài khoản, mật khẩu, token, cookie hoặc IP công khai. Điền PASS/FAIL kèm mô tả tổng hợp; đừng đánh dấu PASS dựa vào Node.js.

| Kiểm tra | Kết quả hiện tại | Tiêu chí |
| --- | --- | --- |
| Parse module | PENDING | Không có lỗi cú pháp, tên script và tùy chọn đúng trong UI |
| Nạp JS cục bộ | PENDING | File phiên bản đọc được; bản xuất lại có digest đúng |
| Cấu hình hiệu lực | PENDING | Chỉ MITM `locket-lab.test`; DIRECT; Host đúng LAN; không proxy/module khác |
| TLS upstream trước MITM | PENDING | Tin cậy CA lab; Safari truy cập fixture, không cảnh báo TLS |
| TLS trong Shadowrocket | PENDING | CA của chính thiết bị; upstream CA lab hợp lệ; không bỏ xác minh TLS |
| Đối chứng module tắt | PENDING | `active` trả `lab` + `subscriber` thô |
| Hook chạy khi module bật | PENDING | `active` trả `lab_result`, version 1.0.0, Gold active |
| free/expired/billing-expired | PENDING | Gold false; feature không usable |
| active/trial/cancelled/lifetime | PENDING | Gold true; ba feature usable trong lab |
| billing-grace | PENDING | Gold true, reason billing_grace |
| unverified | PENDING | Gold false, reason unverified_lab_data |
| server-denied | PENDING | Gold true, client true, server false, usable false |
| client-disabled | PENDING | Gold true, client false, usable false |
| invalid-json | PENDING | Body `{` giữ nguyên, không callback lặp hoặc host crash |
| unavailable | PENDING | HTTP 503 giữ nguyên, không sinh success |
| disconnect/server tắt | PENDING | Báo lỗi kết nối; host vẫn ổn định, không retry do script |
| Lặp ca tổng hợp | PENDING | Không crash/VPN restart qua nhiều lần chạy; ghi số lần thực tế |
| Không kết nối ngoài lab | PENDING | WAN bị chặn/metadata gateway kiểm soát; lab vẫn hoạt động; không phát sinh đích do module |
| Miền ngoài phạm vi | PENDING | Cấu hình hiệu lực không MITM bank/RevenueCat/Locket; không chạy thử đăng nhập ngân hàng |
| Rollback | PENDING | Tắt module, response lab trở lại thô; gỡ profile/config lab thành công |

## Ghi nhận lỗi

Fixture: ___ | HTTP status: ___ | Có `lab_result`: ___ | Bước tái hiện: ___

Nếu trả dữ liệu thô: kiểm tra parse module, local script path, HTTPS decryption, hostname/cổng, method và schema. Nếu TLS thất bại: kiểm tra CA, SAN, hạn dùng, đồng hồ và trust store; không tắt xác minh hoặc sửa pinning.

Các bước trên **không kiểm tra tính năng thật của Locket**. Photobooth/capture 60 giây/microphone/upload/playback đều chưa xác minh và không có quyền production do module tạo ra.
