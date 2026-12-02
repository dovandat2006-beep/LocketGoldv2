# Locket Personal Module — Local Lab 1.0.0

Dự án nghiên cứu đăng ký bằng **dữ liệu giả lập**, dành cho Shadowrocket trên iOS. Module chỉ xử lý `https://locket-lab.test:8443/v1/scenarios/...`. Không chặn API thật của Locket/RevenueCat, không cấp Gold thật và không thay đổi giao dịch App Store.

**Trạng thái bàn giao:** logic và HTTPS cục bộ đã có kiểm thử tự động; chưa chạy Shadowrocket/iPhone. Chưa chứng minh Gold, Photobooth, video 60 giây hoặc âm thanh hoạt động trong ứng dụng Locket. Xem [kết quả](tests/RESULTS.md) và [bảng kiểm iOS](tests/IOS-CHECKLIST.md).

## Các file

```text
LocketLab.module                 Module với đường dẫn script cục bộ, tên cố định phiên bản
scripts/locket.js             Script ES5 dùng $request, $response, $done
tests/fixtures/scenarios.json  11 mẫu tổng hợp, không chứa tài khoản thật
tests/*.test.cjs              Logic, bảo mật, HTTPS, kiểm tra integrity
tests/harness.cjs             Mô phỏng API host, nạp đúng file script cục bộ
tests/IOS-CHECKLIST.md         Tiêu chí xác minh thủ công trên thiết bị
tests/RESULTS.md               Phạm vi bằng chứng và giới hạn
tools/lab-server.cjs          HTTPS server trả dữ liệu tĩnh, không phải proxy
tools/lab-tls.cnf             Cấu hình CA/leaf certificate cho hostname kiểm thử
tools/integrity.cjs           Đối chiếu tập file và SHA-256
SHA256SUMS                    Baseline của toàn bộ nguồn bàn giao
SECURITY.md                   Ranh giới tin cậy, kiểm tra và gỡ bỏ
CHANGELOG.md                  Lịch sử phiên bản
```

## Luồng xử lý và bất biến

Workspace ban đầu trống, không có cơ chế đăng ký để tái sử dụng. Trách nhiệm được đặt tại response hook: kiểm tra đúng URL/phương thức → kiểm tra HTTP 200 và kích thước → parse/validate dữ liệu lab → tính kết quả → `$done` đúng một lần.

- Miền, cổng và đường dẫn phải khớp chính xác ở cả module và script. Không wildcard, query, fragment, userinfo, subdomain hay endpoint subscriber thật.
- Chỉ nhận marker `simulation_only: true`, schema 1, user cố định `lab-user`, product/entitlement hư cấu `lab_gold_monthly`/`lab_gold`, `is_sandbox: true` và timestamp UTC hợp lệ.
- Mốc đánh giá là `request_date` của fixture, cố định ở `2026-12-02T00:00:00.000Z`, không phụ thuộc đồng hồ thiết bị. Đây là mô hình tổng hợp lấy cảm hứng từ RevenueCat REST; **không phải** bản sao đầy đủ CustomerInfo SDK hay hợp đồng API Locket.
- Hủy gia hạn không xóa thời gian đã trả tiền; hết hạn bị chặn, grace period còn hiệu lực vẫn được xét. `expires_date: null` mô phỏng lifetime.
- `verification` là nhãn giả lập, không xác minh chữ ký mật mã. Lab chỉ cho active khi nhãn là `verified`. Không sửa hoặc vô hiệu hóa Trusted Entitlements.
- Không đọc request body/headers, response headers; không ghi log, lưu bền vững, notification hoặc gọi API mạng từ script. Kết quả chỉ chứa các trường dẫn xuất được định nghĩa sẵn.
- Dữ liệu ngoài phạm vi, JSON hỏng, schema sai, HTTP lỗi hoặc thiếu response: `$done({})` giữ nguyên lưu lượng, không tạo quyền hay retry. Nếu kết nối đứt trước response, Shadowrocket có thể không gọi hook; module không khôi phục kết nối đó.

## Nghiên cứu RevenueCat và giới hạn kết luận

RevenueCat thường dùng chuỗi StoreKit/giao dịch → xác thực dịch vụ → CustomerInfo/entitlements → app quyết định hiển thị. SDK có cache; trạng thái unsubscribe hoặc billing issue riêng lẻ không đồng nghĩa hết quyền. Backend của ứng dụng còn có thể kiểm tra quyền độc lập với UI.

Trusted Entitlements cung cấp kết quả kiểm tra chữ ký cho app. Chế độ informational không tự động chặn dữ liệu không xác minh; app phải quyết định cách xử lý. Sửa JSON không tạo được giao dịch hợp lệ hoặc chữ ký thật.

Trong dự án RevenueCat **do bạn sở hữu**, có thể dùng Test Store/Apple Sandbox với App User ID thử nghiệm riêng và cấu hình Sandbox Testing Access. Điều đó cần app/project/API key của bạn; module này không cần và không yêu cầu bất kỳ khóa nào. Không dùng ID tài khoản Locket thật, dashboard của người khác hoặc entitlement quảng bá trên production để kiểm thử.

Chưa có binary, mã nguồn hay bản build được ủy quyền của Locket để xác minh SDK, entitlement ID, cache, endpoint hoặc chính sách feature hiện hành. Vì vậy việc Locket dùng RevenueCat và cách ánh xạ Gold được xem là giả thuyết nghiên cứu, không phải phát hiện đã xác nhận bằng traffic thật.

| Khả năng | Phần có thể nằm ở client | Phần có thể yêu cầu server | Bằng chứng hiện có |
| --- | --- | --- | --- |
| Gold | Badge, paywall, hiển thị UI theo entitlement/cache | Giao dịch và quyền tài khoản hợp lệ | Logic mô phỏng; chưa thử Locket |
| Photobooth | Giao diện camera, ghép bố cục, feature flag | Rollout, hạn mức, chấp nhận nội dung | Chưa xác minh triển khai thực tế |
| Video 60 giây | Timer, capture/encode, giới hạn bản build | Thời lượng/dung lượng, upload, xử lý media | Mô phỏng cờ `video60`; không quay video |
| Âm thanh | Quyền microphone, audio session, track ghi âm | Chấp nhận track/codec, transcoding, phát lại | Mô phỏng cờ `audio`; không thu âm |

Trang trợ giúp chính thức Locket có nêu “Longer videos”; nguồn đã đọc không xác nhận chính xác 60 giây, Photobooth hoặc âm thanh. Bảng trên là phân tách trách nhiệm có thể có, không khẳng định kiến trúc nội bộ Locket.

## Chạy kiểm thử trên máy tính

Cần Node.js 22+ và OpenSSL trong PATH. Không có dependency ngoài, không cần `npm install`. Các lệnh test không tải mã hoặc gọi dịch vụ bên ngoài.

```sh
npm run verify
npm test
node --check scripts/locket.js
```

Test HTTPS cần quyền mở listener `127.0.0.1` trên cổng tạm. Nếu sandbox báo `EPERM`, chạy test trong môi trường cho phép loopback; đừng ghi kết quả đó thành PASS. Chứng chỉ thử nghiệm được tạo trong thư mục tạm và xóa khi test xong.

| Fixture | Gold active | Kết quả tính năng trong lab |
| --- | --- | --- |
| `free` | false | `subscription_inactive` |
| `active`, `trial`, `cancelled`, `lifetime` | true | `allowed_in_lab` |
| `expired`, `billing-expired` | false | `subscription_inactive` |
| `billing-grace` | true | `allowed_in_lab` |
| `unverified` | false | `subscription_inactive` |
| `server-denied` | true | `server_denied` |
| `client-disabled` | true | `client_capability_missing` |

Mỗi feature trả `client_available`, `server_allowed`, `usable_in_lab`, `reason`. `server_allowed` chỉ là policy trong fixture, không phải truy vấn tới server Locket. Cả ba điều kiện Gold + client + server phải đúng thì `usable_in_lab` mới true.

## HTTPS lab cho iPhone

Máy tính và iPhone cần cùng LAN riêng. Không mở cổng router, không tunnel, không proxy ngoài. Server mặc định bind loopback; muốn iPhone truy cập phải chỉ định đúng IP LAN của máy tính.

### 1. Tạo CA và chứng chỉ riêng cho lab

Chạy từ gốc repository. `mkdir` sẽ dừng nếu `.lab-tls` đã tồn tại: không ghi đè khóa cũ. Chạy từng bước và dừng nếu lệnh lỗi. CA/leaf có hạn 7 ngày, leaf chỉ có SAN `locket-lab.test`; không tái sử dụng cho dịch vụ thật.

```sh
umask 077
mkdir -m 700 .lab-tls
openssl req -x509 -newkey rsa:2048 -nodes -days 7 -config tools/lab-tls.cnf -extensions root_ca -subj '/CN=Locket Personal Lab Local CA' -keyout .lab-tls/root.key -out .lab-tls/root.pem
openssl req -new -newkey rsa:2048 -nodes -config tools/lab-tls.cnf -subj '/CN=locket-lab.test' -keyout .lab-tls/server.key -out .lab-tls/server.csr
openssl x509 -req -days 7 -in .lab-tls/server.csr -CA .lab-tls/root.pem -CAkey .lab-tls/root.key -CAcreateserial -extfile tools/lab-tls.cnf -extensions lab_server -out .lab-tls/server.pem
openssl x509 -in .lab-tls/root.pem -outform der -out .lab-tls/root.cer
openssl verify -CAfile .lab-tls/root.pem .lab-tls/server.pem
```

Chỉ chuyển **root.cer công khai** sang thiết bị bằng AirDrop. Không gửi root.key, server.key, p12/pfx hoặc khóa Shadowrocket. Xem fingerprint bằng `openssl x509 -in .lab-tls/root.pem -noout -fingerprint -sha256` và đối chiếu trước khi tin cậy.

### 2. Chạy server

Trên máy tính để thử loopback:

```sh
npm run lab -- --cert .lab-tls/server.pem --key .lab-tls/server.key
curl --noproxy '*' --cacert .lab-tls/root.pem --resolve locket-lab.test:8443:127.0.0.1 https://locket-lab.test:8443/v1/scenarios/active
```

Cho iPhone, dừng server bằng Ctrl+C rồi thay `192.168.1.10` bằng IP LAN thực của máy tính:

```sh
npm run lab -- --host 192.168.1.10 --cert .lab-tls/server.pem --key .lab-tls/server.key
```

Nếu firewall hỏi, chỉ cho phép từ LAN kiểm thử. Server chỉ trả fixture cố định qua GET, từ chối host/path khác, không có upload, access log hoặc chuyển tiếp request. Nó không chạy `scripts/locket.js`; response được sửa bởi Shadowrocket hoặc harness trong test.

### 3. Chuẩn bị cấu hình Shadowrocket biệt lập

Sao lưu cấu hình hiện tại. Tạo cấu hình lab mới không có proxy, subscription hoặc module khác, với phần sau (thay IP LAN):

```ini
[Host]
locket-lab.test = 192.168.1.10

[Rule]
FINAL,DIRECT
```

Không cần sửa hosts/DNS cho miền Locket thật hay RevenueCat. `.test` là miền thử nghiệm; mapping cục bộ phải hoạt động trước khi truy cập. Trong iOS, cho phép Shadowrocket truy cập Local Network nếu được hỏi. Kiểm tra route thực tế là DIRECT.

## Cài module vào Shadowrocket

1. Chạy `npm run verify`, kiểm tra [SECURITY.md](SECURITY.md). Tạo bản cài đặt cục bộ bằng các lệnh dưới đây.
2. Chuyển hai file trong `dist/` sang iPhone qua AirDrop/Files. Lưu bản JS vào vùng script cục bộ mà Shadowrocket của bạn hỗ trợ, **đúng tên** `locket-personal-1.0.0.js`. Trong trình quản lý/editor script của cấu hình, kiểm tra file đọc được. File nằm trong Downloads chưa đồng nghĩa Shadowrocket truy cập được nó.
3. Config → Modules → New Module, dán nội dung `LocketLab.module`, lưu và bật trong cấu hình lab; hoặc dùng nút `+` để nhập Raw URL theo mục GitHub bên dưới. Module không tự tải script.
4. Kiểm tra dòng script vẫn trỏ tới file cục bộ có phiên bản. Nếu bản app yêu cầu đường dẫn nội bộ đầy đủ, chọn file trong UI để lấy đường dẫn đó rồi sửa `script-path` trên **bản cài đặt**. Không dùng đường dẫn macOS và không mở rộng hostname khi gặp lỗi nạp script. Tên menu/vị trí file tùy bản Shadowrocket; bước này còn cần xác minh trên thiết bị.
5. Cài profile `root.cer` của lab và bật tin cậy trong Settings → General → About → Certificate Trust Settings. Trong cấu hình Shadowrocket, vào HTTPS Decryption, tạo CA riêng của Shadowrocket, cài profile và bật tin cậy tương ứng. Đây là **hai CA khác nhau**: CA lab cho upstream HTTPS và CA Shadowrocket cho MITM. Không nhập khóa riêng vào module, không bật bỏ qua xác minh TLS. Nếu Shadowrocket không chấp nhận CA lab qua trust store của thiết bị, dừng kiểm thử và ghi FAIL; không tắt TLS verification.
6. Bật HTTPS Decryption chỉ trên cấu hình lab. Kiểm tra hostname hiệu lực duy nhất là `locket-lab.test`, chọn chế độ routing dùng cấu hình, rồi mở Safari tới URL lab. Không cần mở hay đăng nhập Locket.

```sh
mkdir -p dist
cp scripts/locket.js dist/locket-personal-1.0.0.js
cp LocketLab.module dist/LocketLab.module
shasum -a 256 scripts/locket.js dist/locket-personal-1.0.0.js
```

Hai digest JS phải giống nhau và khớp dòng `scripts/locket.js` trong baseline đáng tin cậy. Sau khi chuyển file, xuất/đọc lại bản script trên thiết bị để so hash khi UI cho phép; tên phiên bản đơn thuần không đảm bảo nội dung.

### Dấu hiệu kiểm thử thành công

- Module tắt: `/v1/scenarios/active` trả `lab` và `subscriber` thô.
- Module bật: cùng URL trả object có `lab_result.version = "1.0.0"`, `simulation_only = true` và Gold active. Thấy dữ liệu thô nghĩa là hook **chưa được chứng minh chạy**.
- `/v1/scenarios/server-denied`: Gold true nhưng `usable_in_lab` false, `reason = "server_denied"` cho cả ba feature.
- `/v1/scenarios/invalid-json`: body `{` giữ nguyên; `/unavailable` trong cùng prefix giữ HTTP 503; `/disconnect` báo lỗi mạng. Lỗi mạng là kết quả mong đợi của fixture lỗi, không phải một response thành công.
- Lần lượt thử các fixture ở bảng trên và điền [IOS-CHECKLIST.md](tests/IOS-CHECKLIST.md). Kết quả chỉ xác nhận lab, không xác nhận tính năng Locket thật.

## Đưa lên GitHub cá nhân và lấy Raw URL

Repository này đã có Git. Tạo repository **trống** trong tài khoản GitHub của bạn. Chọn public nếu cần Shadowrocket tải Raw URL không xác thực; với repo private, dùng cài file cục bộ, không nhúng PAT/token vào URL.

Trước khi commit, kiểm tra hash và nội dung staging; chỉ thêm nguồn được liệt kê, không thêm `.lab-tls`, `dist`, ảnh/video, log hoặc cấu hình chứa chứng chỉ.

```sh
npm run verify
npm test
git add Locket.module LocketLab.module LAB.md scripts tests tools README.md SECURITY.md CHANGELOG.md package.json SHA256SUMS .gitignore .gitattributes
git diff --cached --check
git diff --cached
git commit -m 'Add Locket Personal Lab 1.0.0'
git remote add origin git@github.com:YOUR_USER/YOUR_REPO.git
git push -u origin HEAD
git rev-parse HEAD
```

Nếu `origin` đã có, kiểm tra bằng `git remote -v` và dùng remote đúng thay vì ghi đè. Dự án không tự thực hiện các lệnh commit/push này.

Trên GitHub: mở commit đã kiểm tra → `LocketLab.module` → **Raw** → sao chép URL. Cố định bằng **commit SHA đầy đủ**, không dùng `main`, `latest` hoặc chỉ tag có thể đổi. Mẫu URL (thay cả ba phần trong dấu `<...>`):

```text
https://raw.githubusercontent.com/<YOUR_USER>/<YOUR_REPO>/<FULL_COMMIT_SHA>/LocketLab.module
```

Trong Shadowrocket: Config → Modules → `+` → dán URL → Download → bật. Raw module vẫn trỏ tới script **cục bộ**, do đó phải làm bước chuyển JS ở trên. Không có URL của repository người khác trong module; link nguồn nghiên cứu trong README không được runtime gọi.

## Chẩn đoán Photobooth, video 60 giây và âm thanh

| Triệu chứng | Kiểm tra trong lab | Giả thuyết cần xác minh trên app/bản build được phép |
| --- | --- | --- |
| Không có UI | `client-disabled`, cờ `client_available` | Bản app chưa có code, rollout/A-B flag, cache hoặc UI gate |
| UI có nhưng gửi bị từ chối | `server-denied`, cờ `server_allowed` | Backend entitlement, hạn mức, giới hạn duration/size; JSON client không cấp quyền server |
| Chỉ quay được clip ngắn | Mô phỏng riêng `video60` | Giới hạn capture/timer/encode trong binary, config server, tài nguyên thiết bị |
| Video không có tiếng | Mô phỏng riêng `audio` | Quyền microphone, audio session, track/codec, xử lý upload/playback |
| Gold trả về cũ | So fixture hiện tại với `lab_result` | Cache CustomerInfo/ứng dụng; lỗi mạng hoặc xác minh; không sửa chữ ký |

Các ca lab chứng minh được sự phân biệt client/server, không tìm ra nguyên nhân thực tế trên iPhone của bạn. Để xác định nguyên nhân thật cần tái hiện trên bản build/tài khoản hợp lệ và thông báo lỗi đã loại bỏ dữ liệu nhạy cảm. Không bật MITM production, thu media hay xuất token/cookie để điều tra.

## Nguồn đã đọc ngày 02/12/2026

- [RevenueCat — CustomerInfo](https://www.revenuecat.com/docs/customers/customer-info): trạng thái, ngày hết hạn, unsubscribe/billing issue.
- [RevenueCat — Trusted Entitlements](https://www.revenuecat.com/docs/customers/trusted-entitlements): chữ ký và chế độ informational.
- [RevenueCat — Sandbox](https://www.revenuecat.com/docs/test-and-launch/sandbox) và [Sandbox Testing Access](https://www.revenuecat.com/docs/projects/sandbox-access): tách ID thử nghiệm, chính sách entitlement thử nghiệm.
- [Locket Help — Gold features](https://help.locket.com/en/articles/11057185-what-is-locket-gold-and-what-features-are-included): danh sách tính năng công khai.
- [LOWERTOP/Shadowrocket](https://github.com/LOWERTOP/Shadowrocket): tài liệu **cộng đồng**, không phải đặc tả chính thức; module, local script, MITM `%APPEND%`, thao tác nhập và certificate. Dùng các tùy chọn phổ biến `http-response`, `pattern`, `requires-body`, `max-size`, `timeout`, `script-path`; parser bản iOS thực tế còn phải kiểm tra.

Không sao chép hoặc chạy script từ những nguồn trên. Hướng dẫn gỡ CA/module và cách xem xét dữ liệu mạng nằm trong [SECURITY.md](SECURITY.md).
