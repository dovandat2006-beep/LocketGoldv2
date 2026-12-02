# Chính sách bảo mật — Locket Personal Lab

## Phạm vi và dữ liệu

Script chỉ đọc method/URL, HTTP status và body JSON tổng hợp trên `locket-lab.test:8443`. Không đọc request headers/body, password, token, cookie, media hoặc clipboard; không dùng storage, analytics, log hay notification. Các field lạ trong JSON không được echo vào kết quả dẫn xuất. Ngoài phạm vi, script dừng trước khi đọc body.

HTTPS server là chương trình cục bộ trả fixture tĩnh, không phải proxy. Nó không đọc payload request, không lưu tài khoản hoặc access log, không chuyển tiếp và không thực hiện request outbound. HTTP/TLS stack vẫn nhận địa chỉ kết nối và header để phục vụ request; metadata tồn tại tạm thời trong bộ nhớ, không được lưu bởi mã dự án. Chỉ gửi dữ liệu tổng hợp tới lab, không đưa dữ liệu thật vào endpoint.

Module không khai báo proxy; rule duy nhất cho lab dùng DIRECT. MITM chỉ thêm `locket-lab.test`, không wildcard và không có hostname RevenueCat/Locket/bank thật. `%APPEND%` giữ các thiết lập đang có: nó **không loại bỏ** wildcard hoặc proxy từ cấu hình khác. Vì vậy kiểm thử bằng cấu hình biệt lập và xem cấu hình hiệu lực sau khi merge. Không thể cam kết an toàn cho một cấu hình bên ngoài chưa được kiểm tra.

GitHub Raw chỉ được truy cập nếu bạn chủ động nhập module từ repository cá nhân. GitHub sẽ nhận metadata kết nối tải file thông thường; module/script không gửi dữ liệu ứng dụng lên GitHub. Cài file bằng AirDrop/Files để không cần tải Raw. Tắt đồng bộ iCloud và logging của Shadowrocket trong lab nếu cần giữ mọi artifact cục bộ; mã dự án không kiểm soát tính năng của host app/hệ điều hành.

## Ranh giới tin cậy

- CA Shadowrocket là quyền mạnh có thể giải mã các hostname được cấu hình. Chỉ tạo và tin cậy CA của chính bạn trên thiết bị thử nghiệm; không dùng certificate/key của repository khác.
- CA lab ký leaf đúng SAN `locket-lab.test`. Chỉ import certificate công khai; giữ root/server private key tại máy tính. Không tắt kiểm tra certificate, hostname hoặc pinning. Nếu app thật dùng chữ ký/pinning, dự án không can thiệp.
- Mã script không kiểm chứng mật mã nhãn `verification`; đây là fixture. Không được dùng mô hình này làm hệ thống phân quyền production.
- Kiểm tra URL/schema là lớp bảo vệ độc lập; không thay thế cấu hình MITM đúng. Không thay `.test` bằng tên miền production.
- Có catch lỗi parse/schema và `$done` đúng một lần trong host hợp lệ. Không thể bảo đảm Shadowrocket/iOS/Locket không crash trong mọi trường hợp chưa thử; mạng đứt trước hook thuộc trách nhiệm host.

## Kiểm tra trước khi dùng

1. Đọc toàn bộ `Locket.module`, `scripts/locket.js` và chương trình trong `tools/`. Bảo đảm script path là file cục bộ có phiên bản, không có nguồn từ bên khác.
2. Lấy `SHA256SUMS` từ commit bạn đã kiểm tra qua kênh tin cậy. Chạy `npm run verify`, `npm test`, `git diff --check`. Không cần cài package.
3. Hash phải khớp cả tập file, nội dung và tên file. Verifier từ chối file thêm, thiếu, sửa hoặc symlink trong nguồn được kiểm tra; bỏ qua `.git`, `.lab-tls`, `dist`, `node_modules`, `.DS_Store` và chính manifest. Không chạy mã tự thêm trong các thư mục bị bỏ qua.
4. Kiểm tra bản JS cài đặt giống `scripts/locket.js` bằng SHA-256; không chỉ nhìn tên `1.0.0`. Không có cơ chế SRI runtime được dự án giả định trong Shadowrocket. Hash là kiểm tra **trước cài**, không khóa được file sau khi bạn/host sửa nó.
5. Kiểm tra cấu hình hiệu lực chỉ có MITM `locket-lab.test`, Host mapping đúng IP LAN và DIRECT; không proxy chain, subscription hoặc module khác. Không mở cổng lab ra Internet.
6. Đóng app cá nhân, thử chỉ bằng Safari và fixture; làm bảng kiểm iOS. Đừng đăng nhập, chụp ảnh, quay phim hoặc thu âm để kiểm tra mô hình này.

SHA-256 không chứng minh tác giả nếu kẻ khác sửa cả nguồn, verifier và manifest. Commit SHA đầy đủ cố định nội dung; nguồn commit/baseline vẫn phải được bạn tin cậy, có thể đối chiếu ngoài băng hoặc dùng commit đã ký. Verifier cố ý không có chế độ tự cập nhật baseline: khi thay mã hợp lệ, review lại trước khi tạo manifest mới. Không ghi đè baseline chỉ để làm lỗi integrity biến mất.

## Kiểm chứng không truyền dữ liệu

Kiểm thử tự động đặt bẫy API mạng/log/storage/notification trong host mô phỏng, kiểm tra source runtime không có API I/O/dynamic execution và kiểm tra guard URL. Kiểm thử HTTPS chỉ tạo kết nối loopback tới fixture. Đây là bằng chứng đối với **mã bàn giao**, không phải kiểm toán toàn bộ Shadowrocket hoặc traffic hệ điều hành.

Trên iPhone, dùng cấu hình lab biệt lập và LAN kiểm soát được. Sau khi cài file, có thể chặn WAN ở router cho thiết bị thử nghiệm và máy lab; lab phải tiếp tục hoạt động bằng Host mapping tĩnh. Quan sát bộ đếm/kết nối đích ở gateway hoặc firewall, không thu nội dung HTTPS hay đăng nhập tài khoản. Chỉ chấp nhận kết nối lab tới IP LAN:8443 trong thao tác kiểm thử; phân biệt traffic nền của hệ điều hành bằng so sánh bật/tắt module. Không xuất packet capture/log chứa dữ liệu cá nhân. Nếu thấy kết nối lạ phát sinh do module, dừng và kiểm tra bản mã/hash cùng các module/cấu hình đang bật. Chưa thực hiện kiểm tra packet trên iPhone trong workspace này.

## Xử lý sự cố và gỡ bỏ

Khi có lỗi: tắt module, tắt HTTPS Decryption của cấu hình lab, dừng server bằng Ctrl+C và chuyển về cấu hình trước. Không nới rộng MITM, thêm proxy hoặc bỏ xác minh TLS để chữa lỗi.

Kết thúc thử nghiệm: xóa module/script lab, Host mapping, cấu hình lab và các profile CA lab/CA Shadowrocket đã tạo riêng cho thử nghiệm; tắt tin cậy CA tương ứng. Xóa `.lab-tls/` khi không còn cần khóa/chứng chỉ; không xóa CA đang phục vụ mục đích khác mà chưa kiểm tra. CA hết hạn không thay thế bước gỡ tin cậy/profile.

Nếu phát hiện lỗi, lưu testcase tổng hợp cùng phiên bản iOS/Shadowrocket và hash nguồn, sửa tại bản local. Không đưa token, cookie, Apple ID, user ID thật, private key, media hoặc log cá nhân lên issue GitHub. Dự án cá nhân không có địa chỉ báo lỗi công khai được cấu hình sẵn.
