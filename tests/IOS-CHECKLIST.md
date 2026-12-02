# Kiểm tra iOS/Shadowrocket — chưa thực hiện

Ngày: ___ | iPhone: ___ | iOS: ___ | Shadowrocket version/build: ___

Commit nguồn: ___ | SHA-256 script cài đặt: ___ | Kết luận: **PENDING**

Không ghi serial, Apple ID, tài khoản, mật khẩu, token, cookie hoặc IP công khai. Điền PASS/FAIL kèm mô tả tổng hợp; đừng đánh dấu PASS dựa vào Node.js.

## Bản Mac riêng 1.2.0 — LocketLocal.module

Theo lựa chọn 3: không AI cloud. Mac cần chạy backend trên LAN riêng; xem LOCAL.md. Không bật cùng Locket.module/LocketLab.module. Mọi mục dưới đây còn **PENDING**.

| Kiểm tra | Tiêu chí |
| --- | --- |
| Module/pin | Ba hook, cùng một owner xử lý Firebase; script thuộc repo cá nhân, đủ SHA/hash, không URL main |
| Token | Token Mac riêng nhập tại thiết bị; không token Locket/API key; không xuất vào log/chat/Git |
| DNS/TLS | Host mapping tới Mac, CA backend đúng SAN/hạn; không MITM backend hoặc bỏ TLS verification |
| Catalog | Hiện đúng bốn preset riêng, không tải asset của người khác; không xem UI như bằng chứng capture |
| AI | Có output mới từ model local, app nhận URL LAN và hiển thị ảnh; không chỉ response giả trong test |
| Photobooth | App gửi bốn nguồn ảnh thật, đúng thứ tự; một ảnh phải báo lỗi thay vì lặp giả |
| Backend/model tắt | Hook chạy trả lỗi; không chủ động gửi yêu cầu sang AI cloud |
| Budget | Đo toàn bộ capture → inference → ảnh trong app; không dùng thời gian unit/model để kết luận timeout app |
| URL LAN | Xác minh chính client đọc output; nếu server Locket phải tải URL LAN thì ghi không tương thích, không tự mở tunnel |
| Dữ liệu | Dùng ảnh tổng hợp không nhạy cảm, không xuất URL có signed query hoặc capability token |
| Rollback | Tắt module/MITM trước khi dùng app khác, dừng backend, gỡ Host/CA riêng khi xong; cache có thể còn |

## Bản client 1.1.0 — Locket.module

Người dùng đã chọn thử trên cấu hình riêng và tắt trước khi dùng app khác. Không bật bản client cùng lab. Không kiểm tra bằng cách đăng nhập ngân hàng khi MITM đang bật.

| Kiểm tra | Kết quả hiện tại | Tiêu chí |
| --- | --- | --- |
| Nạp module/script | PENDING | Hai hook request/response đúng argument; Raw script thuộc repo cá nhân, commit đầy đủ, hash đúng |
| TLS và phạm vi | PENDING | Chỉ hai hostname đã nêu, DIRECT, không wildcard/proxy/skip verification |
| Nhận diện app | PENDING | RevenueCat có User-Agent Locket đúng dạng; không ghi lại toàn bộ header/URL subscriber |
| Chữ ký SDK | PENDING | Ghi nhận app chấp nhận hay từ chối response đã sửa; không tắt kiểm tra chữ ký |
| Gold client | PENDING | So sánh UI bật/tắt; không coi badge là bằng chứng quyền server |
| Gold đang active | PENDING | Không thay quyền/ngày hạn hiện có |
| Cấu hình đầy đủ | PENDING | Firebase đúng project/namespace; `NO_CHANGE` không bị biến thành snapshot thiếu |
| Video capture 60 giây | PENDING | Thử nội dung tổng hợp không nhạy cảm, đo duration thực tế; cờ 60 chưa đủ chứng minh |
| Upload/playback 60 giây | PENDING | Ghi kết quả server và phát lại từ nội dung thử; không chỉ nhìn timer |
| Âm thanh | PENDING | Quyền microphone hợp lệ, có audio track và phát lại được trên nội dung thử |
| Lỗi mạng/JSON | PENDING | App/host không crash; lỗi không biến thành success |
| Không đích phụ | PENDING | Không backend AI/YouTube/OpenAI/tunnel; không có request outbound do JS |
| Hoàn tất thử nghiệm | PENDING | Tắt/chuyển cấu hình trước khi dùng app khác; ghi nhận cache có thể còn sau khi tắt |

Photobooth/backend ghép ảnh không được triển khai trong bản client này.

## Bản lab 1.0.0 — LocketLab.module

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
