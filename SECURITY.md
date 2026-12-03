# Bảo mật — Locket Personal Video 1.3.0

## Rủi ro còn lại

Không có cam kết an toàn tuyệt đối hoặc kiểm toán toàn bộ iOS/Shadowrocket/Locket. Mã client không có API gửi mạng, lưu trữ, log, xử lý ảnh hay truy cập microphone. Đã gỡ backend ảnh/AI và dependency Python khỏi phiên bản này. Điều đó không kiểm soát việc lưu/chuyển media của chính Locket.

Rủi ro chính là **MITM và CA được tin cậy**. Hai hostname `api.revenuecat.com`, `firebaseremoteconfig.googleapis.com` dùng chung cho nhiều ứng dụng. Guard JS chỉ lọc dữ liệu; không cô lập TLS theo app. App khác có thể bị giải mã hoặc lỗi pinning. Người dùng đã chọn dùng cấu hình thử riêng, tắt trước khi dùng app khác/ngân hàng. Không kiểm tra ngân hàng bằng cách đăng nhập khi MITM bật.

`%APPEND%` giữ các hostname cũ; module không tự xóa wildcard/proxy của cấu hình khác. Kiểm tra cấu hình hiệu lực sau merge. Không có proxy/tunnel/skip verification trong module này. Khóa CA Shadowrocket phải được giữ riêng; lộ khóa kết hợp khả năng chặn mạng có thể tạo chứng chỉ giả được thiết bị tin cậy.

## Ranh giới dữ liệu

- Chỉ nhận RevenueCat GET subscriber/POST receipt khi User-Agent đúng dạng Locket, và Firebase POST đúng project `locket-4252a`/`641029076083`, namespace firebase:fetch. User-Agent có thể giả, không phải danh tính app xác thực.
- Response hook đọc JSON đăng ký/config vào RAM, có thể gồm ID/metadata do server trả về. Trả lại cho chính app, không ghi log, gửi đi hoặc lưu bền vững. Không đọc request body/receipt, Authorization/Cookie hoặc response headers trong response hook.
- Request hook bỏ validator cache và giữ các header khác nguyên vẹn trên chính kết nối gốc; không xuất credential. Không tải/đọc media, truy cập microphone hoặc thu video.
- HTTP lỗi/304, JSON/schema sai, body quá 512 KiB hoặc Firebase NO_CHANGE được giữ nguyên. ES5, không eval/Function/dynamic loader/mã làm rối; callback một lần.
- Gold là override JSON client theo lựa chọn người dùng để hỗ trợ video; không có giao dịch App Store, quyền server, transaction ID hoặc chữ ký hợp lệ được tạo. Không sửa pinning/Trusted Entitlements để ép app chấp nhận.

## Nguồn và kiểm tra

Shadowrocket tải script theo script-path từ repo của người dùng, pin commit 40 ký tự. GitHub vẫn nhận metadata tải Raw thông thường; script không gửi dữ liệu app tới GitHub. Có thể dùng file JS local như README. Không tải/thi hành script repository tham khảo.

Trước cài: đọc Locket.module và scripts/locket-client.js, lấy SHA256SUMS từ commit tin cậy, chạy npm run verify và npm test. Hai hook phải trỏ cùng script đã pin, digest comment khớp source. Manifest phát hiện file sửa/thiếu/thêm/symlink; không tự reset baseline. Bỏ qua .git, .lab-tls, .local-ai, __pycache__, dist, node_modules, .DS_Store và chính manifest. .local-ai vẫn bị ignore để tránh upload bí mật còn sót từ cài cũ; không còn runtime dùng thư mục đó.

SHA-256 không chứng minh tác giả nếu cả mã/manifest/verifier bị thay. Pin commit cần kết hợp nguồn tin cậy/review; comment digest **không được Shadowrocket tự thực thi như SRI**. Shadowrocket/iOS có log, iCloud và lưu cấu hình riêng; kiểm tra/tắt khi cần, không xuất capture chứa thông tin cá nhân.

Test tổng hợp đặt bẫy API mạng/storage/log/notification, kiểm tra guard và callback. Đây là bằng chứng về mã, **không phải đo packet trên iPhone**. Chỉ quan sát metadata đích trên mạng của bạn nếu cần xác minh, không thu payload nhạy cảm.

## Gỡ bản xử lý ảnh cũ

Bản 1.3.0 đã bỏ module/image hook/backend/model/test ảnh; runtime/model/token/khóa/CA backend và gói dist cũ do dự án tạo trên Mac đã được xóa. Không còn cần server 9443 hoặc quyền firewall Python cho dự án. Không thay cài đặt CA/firewall toàn hệ thống tự động vì có thể dùng cho mục đích khác.

Trên iPhone, tắt/xóa LocketLocal.module, token parameter, Host mapping locket-local.test và profile **Locket Local Private CA** khi chỉ dùng cho backend này. Gỡ MITM cũ api.locketcamera.com và us-central1-locket-4252a.cloudfunctions.net nếu còn kế thừa từ bản ảnh. Chỉ giữ CA Shadowrocket nếu còn dùng module client. Không thể gỡ profile iPhone từ workspace Mac.

Đổi module không xóa config/catalog đã cache hoặc media đã có trên dịch vụ Locket. Để app refresh qua kết nối bình thường; không xóa dữ liệu app để ép refresh. Xóa file trên Mac không phải bảo đảm xóa pháp chứng khỏi swap/backup/APFS snapshot. Lịch sử GitHub cũ vẫn chứa nguồn công khai; không có secret/media/model được đưa vào release.

## Khi ngừng dùng hoặc có lỗi

Tắt HTTPS Decryption/module và chuyển về cấu hình thường trước khi dùng app khác. Không nới MITM/guard hoặc bỏ xác minh để ép chạy. Khi không còn cần, gỡ module và CA đã tạo riêng sau khi kiểm tra mục đích. Lab là tùy chọn mô phỏng, chỉ chạy khi chủ động dùng npm run lab; không phải proxy hoặc backend ảnh.

Báo lỗi bằng testcase tổng hợp, version iOS/Shadowrocket và hash. Không gửi token, cookie, signed URL, ID thật, private key, media hay log đầy đủ lên GitHub/chat.
