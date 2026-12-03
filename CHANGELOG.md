# Changelog

## 1.3.0 — 2026-12-03

- Thu gọn bản client cho video 60 giây và cờ âm thanh. Theo lựa chọn người dùng, giữ Gold phía client để hỗ trợ điều kiện video; không tạo giao dịch hoặc quyền server.
- Chỉ bật các gate `video`, `longer_video`, `camera_roll`; giữ nguyên gate và catalog gốc khác. Không tự mở tính năng Gold khác qua Firebase; entitlement Gold vẫn có thể ảnh hưởng UI do app quyết định.
- Gỡ toàn bộ triển khai Photobooth/AI: module local, catalog, image hook, backend, model, dependency Python, test ảnh và hướng dẫn chạy. Xóa runtime/model/token/khóa/backend CA và gói cài ảnh cũ do dự án tạo trên Mac.
- Chỉ còn hai hostname MITM dùng chung RevenueCat/Firebase; không cần Mac, token hoặc CA backend cho bản client. Cần gỡ module/profile/Host cũ trên iPhone thủ công.
- Lab 1.0.1 chỉ mô phỏng video60/audio và trạng thái đăng ký; bỏ capability ảnh.
- Chưa có cờ đếm ngược được xác minh trong nguồn tham khảo đã đọc. Không thêm khóa đoán; dùng timer native của Locket nếu app hỗ trợ. Bản mới cần kiểm tra capture/audio/timer/upload trên iPhone.

## 1.2.1 — 2026-12-02

- Sửa hook Firebase để nhận cả project ID `locket-4252a` và project number `641029076083`, xác minh từ metadata công khai của chính project. Vẫn giới hạn namespace `firebase:fetch`, không mở sang project khác.
- Khi dùng chế độ local, bật ba gate `camera_filter_sheet`, `camera_filters`, `ai_filters` cùng catalog; bản base giữ nguyên các gate này.
- Tái hiện hai lỗi bằng regression test trước khi sửa; thêm kiểm tra project number gần giống phải bị từ chối.
- Không đổi backend/model/token/CA hoặc image hook. Chưa chứng minh UI hiển thị trên iPhone; còn cần kiểm tra fetch/cache và tương thích app thực tế.

## Sửa hướng dẫn — 2026-12-02

- Thêm bước mở đúng thư mục dự án trước khi chạy lệnh cài đặt/runtime.
- Sửa manifest SHA-256 để khớp chính xác nội dung hướng dẫn được phát hành; không thay mã runtime/model.

## 1.2.0 — 2026-12-02

- Theo lựa chọn xử lý hoàn toàn trên máy riêng, thêm `LocketLocal.module`, image hook, HTTPS backend LAN, Photobooth strip/grid bốn ảnh và SD-Turbo image-to-image chạy bằng Metal trên Mac.
- Bản base vẫn không có backend ảnh; bản local dùng cùng chủ sở hữu xử lý Firebase để không có response hook chồng lấn. Thêm catalog riêng, không asset/AI service/YouTube từ nguồn ngoài.
- Khóa dependency bằng hash và model bằng commit/SHA-256; chỉ safetensors, local files và inference offline. Runtime/model/token/TLS/proof nằm trong `.local-ai/` và bị loại khỏi Git.
- Xác thực token riêng, giới hạn ảnh/tác vụ/output, xử lý ảnh trong RAM, không log, TTL output, chống SSRF/DNS rebinding/redirect và loại EXIF. Lỗi trong image hook không chủ động chuyển sang AI cloud.
- Kiểm thử Photobooth/HTTPS/ảnh tổng hợp; model thật đã tạo ảnh trong khi socket outbound Python bị chặn. Profile 512 px chậm; profile 256 px dùng attention chuẩn tạo ảnh hợp lệ trong khoảng 1,20–3,68 giây ở lần đo.
- Chưa xác minh UI/capture bốn ảnh/TLS/response bridge/timeout trên iPhone. Không tuyên bố Photobooth hoặc AI trong ứng dụng Locket đã hoạt động.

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
