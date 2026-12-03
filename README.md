# Locket Personal Video 1.3.0

Module Shadowrocket cho cấu hình video **60 giây và âm thanh**, giữ Gold phía client theo lựa chọn của người dùng. Không cần Mac chạy server, token hoặc CA backend. Phần Photobooth/AI đã được gỡ. Chỉ cài **Locket.module**; LocketLab.module dành riêng cho dữ liệu giả lập, không bật cùng bản client.

## Chức năng và mức xác minh

| Chức năng | Mã hiện tại làm gì | Bằng chứng |
| --- | --- | --- |
| Gold client | Sửa JSON RevenueCat khi nhận diện User-Agent Locket; giữ Gold active/lifetime và metadata khác | Test tổng hợp; không tạo giao dịch hoặc quyền Gold server |
| Video 60 giây | Đặt giới hạn camera/camera roll và các alias video thành 60; giữ bitrate và cấu hình khác | Test JSON; quay, gửi và phát lại trên iPhone còn cần xác minh riêng |
| Âm thanh | Bật ba cờ video sound/microphone | Test JSON; không cấp quyền microphone iOS hoặc tạo audio track |
| Đếm ngược | Phụ thuộc timer native trong ứng dụng | Chưa có cờ timer được xác minh; module không thêm UI hoặc bộ đếm riêng |
| Lab | 11 trạng thái đăng ký tổng hợp, phân biệt client/server cho video60 và audio | Test fixture/HTTPS loopback; xem [LAB.md](LAB.md) |

Người dùng đã báo bản trước hoạt động, chưa nêu riêng kết quả capture 60 giây, audio, upload và timer. Bản 1.3.0 sau thu gọn chưa được thử trên iPhone. Không coi test Node.js hoặc badge Gold là bằng chứng tính năng/server hoạt động.

Firebase chỉ bật gate `video`, `longer_video`, `camera_roll`; không ép mở các gate Gold khác. Giữ entitlement Gold có thể vẫn ảnh hưởng các UI khác theo code của app, không cô lập riêng entitlement cho video được. Giữ nguyên catalog bộ lọc gốc của app, không còn chèn preset/capture hay xử lý ảnh của dự án.

## Cài hoặc chuyển từ bản cũ

1. Dùng cấu hình thử riêng. Tắt/xóa LocketLocal.module và module Locket cũ; chỉ bật Locket.module mới. Raw module đã pin không tự thay bằng bản mới.
2. Gỡ mapping `locket-local.test`, token parameters và profile **Locket Local Private CA** nếu không còn dùng. CA backend này khác CA Shadowrocket. Kiểm tra cấu hình hiệu lực, gỡ hai MITM cũ `api.locketcamera.com`, `us-central1-locket-4252a.cloudfunctions.net` nếu chỉ thêm cho module ảnh. Không gỡ thiết lập thuộc mục đích khác.
3. Trên GitHub cá nhân, mở commit phát hành → Locket.module → Raw. Trong Shadowrocket: Config → Modules → `+` → dán Raw URL → tải. Mẫu URL:

   `https://raw.githubusercontent.com/dovandat2006-beep/LocketGoldv2/<FULL_COMMIT_SHA>/Locket.module`

4. Kiểm tra script-path trỏ tới commit SHA đầy đủ trong chính repository của bạn; comment SHA-256 khớp source. Không dùng URL script `main`/`latest`, không nhúng GitHub PAT vào URL. Nếu cài JS local, chép scripts/locket-client.js thành `locket-client-1.3.0.js` vào vùng script Shadowrocket hỗ trợ, đổi cả hai script-path và so hash.
5. Bật HTTPS Decryption với CA Shadowrocket tự tạo và tin cậy trên iPhone. Chỉ MITM `api.revenuecat.com`, `firebaseremoteconfig.googleapis.com`; không wildcard, không skip verification. Dùng routing cấu hình/DIRECT, không proxy ngoài.
6. Đóng/mở Locket, cấp quyền microphone trong iOS nếu muốn ghi âm. Dùng clip thử không nhạy cảm: đo duration, kiểm tra audio khi phát lại, timer và gửi thành công theo [bảng kiểm](tests/IOS-CHECKLIST.md). Không chia sẻ media, header, token hoặc log đầy đủ.
7. Chuyển về cấu hình thường/tắt MITM **trước khi dùng ứng dụng khác**, nhất là ngân hàng. Hai hostname là dịch vụ dùng chung, JS không cô lập được TLS theo app.

Tên menu tùy bản Shadowrocket. Lỗi parser/TLS/chữ ký phải ghi FAIL; không nới hostname hoặc bỏ kiểm tra bảo mật để ép chạy. Cache config/catalog cũ có thể còn sau khi đổi module; để app fetch cấu hình mới, không xóa dữ liệu app để ép refresh.

## Kiểm tra nguồn

Node.js 22+ và OpenSSL, không có dependency npm ngoài, không cần npm install:

```sh
npm run verify
npm test
node --check scripts/locket-client.js
node --check scripts/locket.js
```

Test dùng fixture và loopback, không gọi API Locket/RevenueCat/Firebase thật. Cần môi trường cho phép listener 127.0.0.1. Xem [kết quả](tests/RESULTS.md), [bảo mật](SECURITY.md), [thay đổi](CHANGELOG.md).

SHA256SUMS kiểm tra cả tập file và nội dung. Comment hash không phải SRI runtime của Shadowrocket. Pin commit không thay thế review source. Khi thay code: review/test → tạo baseline mới → publish runtime → pin module tới commit runtime → review/verify gói cuối. Không tự reset baseline để che lỗi integrity.

## Đưa lên GitHub

Repository: [dovandat2006-beep/LocketGoldv2](https://github.com/dovandat2006-beep/LocketGoldv2). Chỉ đưa nguồn/tài liệu/test/manifest; không token, khóa, CA riêng, media, log, model hoặc runtime. Kiểm tra git diff và staging trước commit/push; workspace có staging dở thì không reset hoặc ghi đè lịch sử. Xóa file nguồn ảnh đã bỏ trong commit mới; các commit cũ vẫn giữ lịch sử nguồn công khai, không có bí mật được publish.

Có thể publish bằng GitHub connector hoặc Git. Với Git, kiểm tra remote đúng, stage thay đổi đã review kể cả các file bị xóa, commit rồi push; sau đó lấy SHA commit bằng `git rev-parse HEAD` và dùng Raw URL cố định ở trên. Repository private: cài file local, không đưa token truy cập vào URL.

## Giới hạn và chẩn đoán

- Clip ngắn: app không đọc cờ/alias, cache hoặc giới hạn build/server. Module không thêm capture/encode vào binary.
- Không có tiếng: kiểm tra quyền microphone, audio session/track/codec và phát lại. Cờ true chưa chứng minh có tiếng.
- Không thấy đếm ngược: app chưa có UI hoặc không bật timer; chưa có cấu hình được chứng minh để thêm nó qua module.
- Gửi bị từ chối: backend vẫn kiểm tra quyền, thời lượng, dung lượng và codec độc lập với JSON client.
- HTTP lỗi, JSON/schema lạ, body trên 512 KiB, Firebase NO_CHANGE: giữ nguyên, không giả success hoặc snapshot thiếu.
- App khác lỗi TLS: tắt cấu hình thử ngay. Xem SECURITY.md về hostname dùng chung.

Nguồn tên config/video: [module tham khảo tại commit cố định](https://github.com/nghhoag05-art/Locket-60s-AI/tree/9b750709f83f3eacb7e380470f7f585addcfdb95). Chỉ đọc để nghiên cứu, không chạy hoặc tải mã đó vào runtime. Chưa thấy cờ timer trong file cấu hình đã đọc. Tài liệu nền: [CustomerInfo](https://www.revenuecat.com/docs/customers/customer-info), [Trusted Entitlements](https://www.revenuecat.com/docs/customers/trusted-entitlements), [Shadowrocket cộng đồng](https://github.com/LOWERTOP/Shadowrocket).
