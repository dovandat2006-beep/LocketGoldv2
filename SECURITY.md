# Chính sách bảo mật — Locket Personal Module 1.2.0

## Bổ sung xử lý riêng trên Mac theo lựa chọn 3

`LocketLocal.module` là bản đầy đủ thay cho base/lab khi dùng Photobooth và AI. Người dùng đã chọn mọi xử lý ảnh/AI trên máy riêng. Không dùng OpenAI/API cloud, tunnel hoặc backend của nguồn tham khảo. Xem [LOCAL.md](LOCAL.md). Các mô tả script không có I/O ở phần dưới áp dụng **bản base**, không phải image hook riêng.

- Image hook chỉ POST tới origin cố định `https://locket-local.test:9443`, không nhận endpoint từ request. Chỉ chuyển preset riêng và URL ảnh, không chuyển header/token đăng nhập Locket, user ID hoặc prompt tự do. Token kết nối là bí mật riêng 32 byte, lưu trên Mac với quyền owner-only và nhập trực tiếp vào tham số module trên iPhone; tắt iCloud sync nếu cần.
- Backend chỉ bind loopback hoặc IP LAN cụ thể, xác minh Host và bearer token, giới hạn một tác vụ/tám kết nối. Không public IP, wildcard bind, proxy/tunnel hoặc CORS. TLS phải được tin cậy đúng CA/SAN, không skip verification. Không MITM hostname backend.
- Native adapter dùng URL ảnh mà Locket cung cấp; URL có thể đã chứa signed query/token tải ảnh. Nó được chuyển nguyên qua HTTPS tới máy riêng và host storage gốc để tải ảnh, không ghi log/lưu vào cơ sở dữ liệu. Chỉ ba hostname nguồn trong code được chấp nhận; DNS phải ra IP public và kết nối được pin tới IP đã kiểm tra, TLS vẫn xác minh hostname. Không redirect, URL tùy ý hoặc forward credential.
- API base64 cho phép ảnh tổng hợp hoàn toàn offline. Xử lý trong RAM, loại EXIF/GPS, không ghi file ảnh. Output RAM tối đa bốn ảnh/16 MiB, TTL 120 giây và dọn mỗi hai giây. URL output là capability 256 bit: người trong LAN biết URL có thể xem tới khi hết hạn. Không có endpoint liệt kê ảnh. macOS swap nằm ngoài kiểm soát mã.
- Model chỉ load safetensors/config local đã pin commit/hash; dependency được khóa bằng hash. Tắt HF/Transformers network/telemetry khi inference. Bước cài đặt tải package/model công khai có mạng; không có ảnh người dùng trong bước này. `.local-ai/` chứa runtime/model/token/khóa/proof và không được đưa lên GitHub.
- Khi hook ảnh được thực thi, lỗi hoặc timeout được trả về app, không chủ động fall through sang AI cloud. Không đảm bảo trường hợp host bỏ qua hook, body vượt ngưỡng, MITM/module chưa chạy hoặc app đổi endpoint. Mã không biến toàn bộ traffic/capture/upload của Locket thành offline. Không thử ảnh nhạy cảm để xác minh tích hợp.
- Photobooth đòi bốn ảnh; không lặp một ảnh rồi báo chụp bốn lần. Chưa chứng minh Locket thực sự gửi bốn URL hoặc chấp nhận URL kết quả LAN. Không báo app hoạt động chỉ từ test backend/model.

## Hai chế độ và thay đổi đã được chọn

`Locket.module` 1.1.0 can thiệp response thật phía client. `LocketLab.module` 1.0.0 chỉ mô phỏng trên `locket-lab.test`. Không bật đồng thời. Yêu cầu mới thay phạm vi chỉ-lab bằng client override tương tự nguồn tham khảo; người dùng đã xác nhận **cho phép hostname MITM dùng chung trên cấu hình thử riêng, tắt khi dùng app khác**.

MITM bản client: chỉ `api.revenuecat.com` và `firebaseremoteconfig.googleapis.com`, không wildcard. Cả hai là hostname chung. Dù JS chỉ sửa RevenueCat nhận diện Locket và Firebase project cụ thể, TLS tới hostname đó của app khác vẫn có thể bị giải mã hoặc lỗi pinning. User-Agent không xác thực app và không tạo được cô lập theo ứng dụng. Không tuyên bố module vô ảnh hưởng tới ngân hàng/app RevenueCat khác ở tầng TLS. Tắt/chuyển cấu hình thử trước khi dùng app khác.

`%APPEND%` giữ cấu hình sẵn có, không loại wildcard/proxy từ module khác. Xem cấu hình hiệu lực sau merge, dùng cấu hình thử không có module/proxy/subscription khác. Module khai báo DIRECT, không proxy ngoài hoặc tunnel.

## Dữ liệu mà mã đọc

Bản client đọc method/URL để chọn đúng endpoint; RevenueCat đọc tên các header và giá trị User-Agent để chọn Locket. Response hook đọc body JSON đăng ký/config khi HTTP 200 trong phạm vi. Body này có thể chứa user ID/metadata do server trả về: chỉ biến đổi trong bộ nhớ và trả lại chính app, không lưu bền vững, log, notification hoặc gửi sang máy khác.

Request hook khi có validator cần bỏ sẽ sao chép các header còn lại cho cùng request, bao gồm Authorization/Cookie đang có. Không ghi chúng ra ngoài, không sửa thông tin xác thực hoặc đọc/sửa request body/receipt. Response hook không đọc Authorization/Cookie hoặc response headers. Runtime không có HTTP client/fetch/WebSocket/loader, eval hoặc mã làm rối. Không có cơ chế tải/xử lý ảnh, video, microphone, OpenAI, YouTube, backend AI hoặc analytics. Cờ audio không cấp quyền microphone của iOS.

Ngoài URL/schema/method/UA được nhận diện, JS giữ nguyên dữ liệu. HTTP lỗi/304, body hỏng/quá lớn hoặc nested Firebase JSON hỏng không bị biến thành success. Giới hạn body: client 512 KiB, lab 16 KiB. Không thêm receipt/transaction ID thật hoặc giả vào request, không sửa chữ ký RevenueCat, pinning hoặc xác minh TLS. Override Gold chỉ là JSON trên máy, không phải dữ liệu phân quyền production đáng tin cậy.

Bản lab chỉ đọc method/URL, status và JSON tổng hợp; không đọc request headers/body hoặc response headers. HTTPS server lab trả fixture tĩnh, không phải proxy, không đọc payload request và không có access log/outbound. HTTP/TLS stack vẫn nhận metadata kết nối tạm thời trong bộ nhớ. Không đưa thông tin thật vào endpoint lab.

## Tải script và kiểm tra nguồn

Bản client phát hành chỉ tải script từ repository **của người dùng** `dovandat2006-beep/LocketGoldv2`, URL cố định bằng commit SHA đầy đủ. Không tải/thi hành script từ nguồn tham khảo. Mã runtime không tự tải script; Shadowrocket tải nguồn do `script-path` khai báo. Nếu muốn giữ việc cài hoàn toàn cục bộ, dùng hướng dẫn đổi cả hai script-path trong README.

GitHub nhận metadata mạng thông thường khi tải file Raw; không có request gửi dữ liệu app tới GitHub từ JS. Shadowrocket/iOS có thể có logging, iCloud và thống kê độc lập: tắt các tính năng này trong cấu hình thử khi cần, không xuất capture có thông tin cá nhân. Không dùng private-repo PAT trong URL.

1. Đọc `Locket.module`, `scripts/locket-client.js`, `LocketLab.module`, script lab và chương trình trong `tools/`.
2. Lấy `SHA256SUMS` từ commit đã kiểm tra qua nguồn tin cậy; chạy `npm run verify`, `npm test`. Không cần cài package.
3. Kiểm tra cả hai hook cùng một URL script thuộc repo của bạn, commit đủ 40 ký tự hex, không có `main`, `latest`, URL nguồn khác hoặc tham số theo dõi.
4. Đối chiếu SHA-256 comment trong module với source đã pin và dòng tương ứng trong manifest. Nếu cài file local, so hash sau khi chuyển sang thiết bị qua bản xuất lại khi UI hỗ trợ.
5. Chỉ cài CA Shadowrocket tự tạo, không key/profile từ người khác. Không bật skip verification hoặc làm giả trạng thái Trusted Entitlements. Dừng nếu trust/signature verification thất bại.
6. Hoàn thành [IOS-CHECKLIST.md](tests/IOS-CHECKLIST.md) trên cấu hình thử riêng; không nhập tài khoản ngân hàng khi MITM bật.

Manifest kiểm tra tập file và nội dung; phát hiện file sửa/thiếu/thêm/symlink. Bỏ qua `.git`, `.lab-tls`, `.local-ai`, `__pycache__`, `dist`, `node_modules`, `.DS_Store` và chính manifest. Model có manifest kiểm tra riêng. Không chạy mã lạ trong thư mục bị bỏ qua. Verifier không có chế độ reset baseline.

SHA-256 không chứng minh tác giả khi kẻ khác có thể sửa cả source/verifier/manifest. Cần tin cậy commit/baseline, có thể đối chiếu ngoài băng hoặc dùng commit đã ký. Pin commit cố định nguồn tải, không ngăn người dùng/host sửa bản đã tải. Comment hash là kiểm tra trước cài, **không phải SRI runtime** của Shadowrocket. Tạo manifest mới chỉ sau khi review thay đổi hợp lệ, không để che lỗi integrity.

## Bằng chứng không gửi dữ liệu

Test dùng dữ liệu tổng hợp và bẫy các API mạng/storage/log/notification của host. Source runtime bị kiểm tra API nguy hiểm, kiểu URL/method/UA, giới hạn body và callback đúng một lần. Test giữ nguyên Authorization/Cookie bằng canary tổng hợp và chứng minh response hook không đọc chúng. Không test nào gọi Locket/RevenueCat/Firebase thật.

Đây là bằng chứng của mã, không phải kiểm toán toàn bộ Shadowrocket/iOS. Chưa đo packet trên iPhone. Kiểm tra trên mạng do bạn kiểm soát bằng metadata đích và so sánh bật/tắt; không thu payload, đăng nhập ngân hàng hoặc xuất token/media. Đích do module khai báo chỉ là hai API gốc và GitHub để nạp script. Traffic gốc của Locket vẫn tồn tại; module không kiểm soát chính sách dữ liệu của chính app. Test lab có thể chặn WAN và dùng Host mapping cục bộ.

## Rollback và cache

Nếu có lỗi, tắt HTTPS Decryption/module và chuyển về cấu hình thường. Không nới hostname, UA guard hoặc bỏ xác minh để ép hoạt động. Gold/config đã tải có thể còn trong cache của SDK/app; tắt module không lập tức xóa chúng. Đóng/mở app và để app làm mới qua kết nối bình thường; không xóa dữ liệu app vì có nguy cơ mất dữ liệu và không giả giao dịch để khôi phục cache.

Sau thử nghiệm, gỡ module/script/config và profile CA đã tạo riêng nếu không còn cần. Không gỡ CA của mục đích khác mà chưa kiểm tra. Với lab, dừng server và xóa `.lab-tls/` khi không còn dùng khóa. CA hết hạn không thay thế gỡ profile/tin cậy.

Báo lỗi bằng testcase tổng hợp, phiên bản iOS/Shadowrocket và hash. Không đăng URL subscriber, token, cookie, Apple ID, user ID thật, private key, media hoặc log đầy đủ lên GitHub/chat.
