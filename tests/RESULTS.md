# Báo cáo kiểm thử

## Sửa catalog 1.2.1

- Trước sửa: hai regression test thất bại — catalog được tạo nhưng picker gates vẫn disabled; URL dùng project number bị bỏ qua cả cache hook và response hook.
- Metadata công khai `https://locket-4252a.firebaseapp.com/__/firebase/init.json` xác nhận project ID `locket-4252a`, project number `641029076083`. Chỉ lấy hai trường định danh, không giữ API key hoặc dữ liệu cá nhân.
- Sau sửa: 54 kiểm thử tập trung PASS; giữ nguyên gate không liên quan, base mode không bật local picker, chỉ nhận đúng hai định danh của cùng project và từ chối số gần giống.
- Toàn bộ JavaScript: **135/135 PASS**, gồm kiểm tra loopback và hồi quy bảo mật. Không chạy lại model vì backend/inference không đổi. Chưa có bằng chứng group hiển thị trong app iPhone hoặc hook Firebase thực tế đã được gọi.

## Bản riêng trên Mac 1.2.0

Ngày: 02/12/2026. Mac ARM64, RAM 8 GB, Python 3.10.22, Pillow 11.3.0, Torch 2.8.0/MPS, Diffusers 0.36.0. Trọng số SD-Turbo được pin commit và kiểm tra đủ SHA-256, không dùng remote custom code.

- **Backend: 18/18 PASS**, dùng HTTPS loopback và dữ liệu ảnh tổng hợp. Kiểm tra auth/Host, pixel và thứ tự bốn ảnh, PNG/JPEG/WebP, loại EXIF, JSON/encoding/schema sai, một ảnh không bị lặp thành bốn, SSRF/DNS rebinding/redirect, giới hạn/output expiry/model integrity, busy và thiếu model. Model giả trong test HTTP chỉ chứng minh hợp đồng API, không tính là inference AI thật.
- **Model thật, profile 256 px:** chạy `local/smoke_ai.py` ngoài sandbox GPU, trong khi `socket.socket.connect` và `socket.create_connection` của Python bị chặn. Watercolor **3,68 s**, ink **1,20 s**, tổng load + hai tác vụ **17,69 s**. Hai output hợp lệ 256×256, khác input, đã xem trực quan; chỉ dùng hình học tổng hợp, không dùng ảnh cá nhân. Proof ở `.local-ai/proof/ai-proof.json` và PNG local, không đưa lên GitHub.
- Profile thử ban đầu 512 px tạo được ảnh nhưng mất 112,33/186,86 s. Một lần thử 256 px với attention slicing cho ảnh constant/NaN và bị guard từ chối, không tính PASS. Profile phát hành dùng attention chuẩn của PyTorch, 256 px và một denoise step hiệu dụng. Không chạy model lớn/512 cùng test khác trên máy 8 GB.
- **JavaScript: 131/131 PASS**, gồm 11 ca local hook/catalog mới và 120 ca hồi quy. Kiểm tra endpoint local cố định, không forward header/token Locket, lỗi không chủ động fall through, timeout/late callback, schema/URL không nhận diện và không có hook Firebase chồng lấn.
- **HTTPS + model thật: PASS** với ảnh ngôi nhà tổng hợp được gửi base64 tới backend loopback có token/TLS, đọc lại output PNG 256×256 không EXIF. Request **2,38 s**, tổng load + request **15,13 s**. Chặn kết nối TCP không phải loopback của Python trong giai đoạn request; không dùng ảnh cá nhân. Server được dừng và output RAM được xóa khi proof xong.

Chưa có kiểm chứng iPhone: catalog, bốn lần capture, body/schema native, callback response, TLS trust/DNS backend và timeout app. Tốc độ trên Mac không chứng minh app Locket dùng được. Photobooth/AI local không cấp quyền Gold server.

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
