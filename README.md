# Locket Personal Module 1.2.1

Bản Shadowrocket can thiệp **response phía client của Locket**, tương tự cơ chế trong module tham khảo bạn cung cấp. `Locket.module` hiện là bản client; bản giả lập ban đầu được giữ tại [LocketLab.module](LocketLab.module) và [LAB.md](LAB.md).

Theo lựa chọn 3, đã thêm **[LocketLocal.module](LocketLocal.module)** và [hướng dẫn Photobooth + AI trên Mac](LOCAL.md). Bản này thay thế module base khi cần xử lý ảnh; không bật hai bản cùng lúc. Cần Mac chạy backend riêng, token riêng và HTTPS nội bộ. Không có API AI cloud hoặc phí API. Model đã chạy thật với ảnh tổng hợp, nhưng tích hợp chụp trong Locket vẫn chưa xác minh trên iPhone.

**Chưa kiểm thử trên iPhone.** Kiểm thử Node.js chỉ chứng minh biến đổi JSON/header và các guard. Không tạo giao dịch App Store, không cấp quyền Gold trên server, không xác nhận quay/gửi video 60 giây hoặc ghi/phát âm thanh thành công.

## Bản client làm gì

- Với GET `/v1/subscribers/<id>` và POST `/v1/receipts` của `api.revenuecat.com`, chỉ sửa khi User-Agent bắt đầu bằng `Locket/`, `Locket ` hoặc đúng `Locket` (không phân biệt hoa thường). User-Agent khác/thiếu/trùng bị bỏ qua trước khi đọc response body. Đây là bộ lọc, không xác thực danh tính app.
- Trong HTTP 200 có schema subscriber nhận diện được, chèn entitlement `Gold` và subscription `locket_1600_1y` vào JSON trả về client. Ngày hết hạn 2099 và `is_sandbox: true` chỉ là giá trị override trên máy; không có giao dịch, receipt hoặc transaction ID được tạo/gửi. Giữ nguyên Gold đang active/lifetime, sản phẩm khác và metadata.
- Chỉ sửa Firebase Remote Config của project `locket-4252a` hoặc định danh số tương ứng `641029076083`, namespace `firebase:fetch`. Cho phép query Firebase, không ghi lại URL/giá trị query. Nới các cờ và giới hạn video tương ứng thành 60 giây, bật cờ video/audio đã thấy trong nguồn tham khảo, giữ bitrate và thiết lập không liên quan. Chế độ local bật thêm ba gate mở bộ lọc cùng catalog; bản base giữ nguyên các gate đó.
- Request hook chỉ loại bỏ các cache validator phù hợp để có cơ hội nhận body mới. Không đọc/sửa request body. Khi phải trả lại headers, giữ nguyên Authorization/Cookie và header khác cho chính kết nối gốc; không lưu hoặc gửi chúng tới nơi khác.
- HTTP lỗi, JSON/schema lạ, body trên 512 KiB, Firebase `NO_CHANGE` hoặc nested config hỏng: giữ nguyên, không tự sinh snapshot còn thiếu. Không đổi chữ ký RevenueCat, không tắt TLS/pinning hoặc giả kết quả xác minh.

Một số tính năng có thể vẫn bị chặn bởi SDK, bản build, cache, quyền microphone/camera, signature verification hoặc server. Cờ cấu hình là đề nghị cho client; script không thể thêm code capture/encode còn thiếu trong binary.

## Phạm vi đã chọn

Bạn đã chọn **cho phép MITM hostname dùng chung trong cấu hình thử riêng, tắt khi dùng app khác**. Hai hostname là `api.revenuecat.com` và `firebaseremoteconfig.googleapis.com`; không wildcard. Dù guard không sửa JSON app khác, TLS tới cùng hostname vẫn có thể bị MITM và gặp lỗi pinning. Không có cam kết cô lập theo app. Tắt/chuyển về cấu hình thường trước khi dùng ngân hàng hoặc app cá nhân khác.

**Module base Locket.module** không tích hợp YouTube, OpenAI, tunnel, backend ảnh, analytics hoặc quảng cáo giới thiệu; script base không có API gửi mạng/storage/log. **LocketLocal.module** bổ sung backend riêng trên Mac, hai bố cục Photobooth và hai preset AI local. Xem [LOCAL.md](LOCAL.md) về phạm vi ảnh, model, thời gian chờ và cấu hình. Không dùng backend hay asset/catalog của người khác.

## Cài trên Shadowrocket

1. Đọc [SECURITY.md](SECURITY.md), kiểm tra `SHA256SUMS`, dùng cấu hình thử mới không có module/proxy khác. Chỉ bật **một** trong base client, local hoặc lab.
2. Vào Config → Modules → `+`, nhập Raw URL `Locket.module` từ commit đã kiểm tra trong repository cá nhân:

   `https://raw.githubusercontent.com/dovandat2006-beep/LocketGoldv2/<FULL_COMMIT_SHA>/Locket.module`

   Mở commit trên GitHub → chọn file → Raw để lấy URL. Không dùng nhánh `main` hoặc tag có thể đổi để cố định phiên bản.
3. Bản phát hành `Locket.module` trỏ script về **commit SHA đầy đủ trên chính repo của bạn**. Kiểm tra mục Script URL tải thành công và không xuất hiện domain script của người khác. Không cần chuyển JS thủ công khi dùng bản phát hành đã pin URL.
4. Trong cấu hình thử, chọn routing dùng cấu hình và DIRECT. Module có hai rule DIRECT cho các hostname cần thiết, không khai báo proxy. Trước khi bật, kiểm tra cấu hình hiệu lực không có wildcard hoặc proxy kế thừa.
5. Bật HTTPS Decryption trong cấu hình thử; tạo/cài CA Shadowrocket của chính bạn, bật tin cậy tại Settings → General → About → Certificate Trust Settings. Không dùng CA lab `.test` cho bản client và không cài khóa/chứng chỉ của nguồn tham khảo. Không bật skip verification.
6. Đóng hẳn rồi mở Locket, kiểm tra UI và chức năng bằng nội dung thử không nhạy cảm. Dùng [bảng kiểm iOS](tests/IOS-CHECKLIST.md) để ghi kết quả. Không gửi token, cookie, URL subscriber, ảnh/video riêng tư hoặc log đầy đủ vào chat/issue.
7. Kết thúc thử nghiệm: tắt HTTPS Decryption/module hoặc chuyển lại cấu hình thường **trước khi dùng app khác**. Dữ liệu cấu hình/entitlement đã tải có thể còn trong cache; đóng/mở app và chờ app refresh qua kết nối bình thường. Tắt module không đảm bảo cache mất ngay.

Tên menu có thể khác tùy bản Shadowrocket. Nếu TLS, parser hoặc script không chạy, ghi FAIL và dừng; không mở rộng MITM hoặc bỏ guard để ép chạy. Chưa có bằng chứng local script path/Raw loader, `$argument`, HTTP hook và trust store trên thiết bị của bạn.

### Cài script hoàn toàn cục bộ

Chạy `npm run verify`, chép `scripts/locket-client.js` thành `locket-client-1.2.1.js` vào vùng script cục bộ mà app hỗ trợ. Trong bản module cài trên máy, thay cả hai `script-path` bằng đường dẫn file đó và so SHA-256 với dòng nguồn trong `SHA256SUMS`. Bản cài file không cần tải script từ GitHub. Nếu UI yêu cầu đường dẫn nội bộ đầy đủ, chọn file để lấy đường dẫn; không dùng đường dẫn macOS. Với LocketLocal.module, cài thêm `scripts/locket-local.js` thành `locket-local-1.2.0.js` và đổi hook ảnh tương ứng.

## Kiểm tra trên máy tính

Cần Node.js 22+ và OpenSSL. Không có dependency ngoài và không cần `npm install`.

```sh
npm run verify
npm test
node --check scripts/locket-client.js
```

Test dùng fixture tổng hợp và HTTPS loopback, không gọi RevenueCat/Firebase/Locket/OpenAI thật. Cần môi trường cho phép mở listener `127.0.0.1`. Xem [RESULTS.md](tests/RESULTS.md) để biết bằng chứng cụ thể; bảng kiểm iPhone vẫn PENDING.

## Chẩn đoán nhanh

| Triệu chứng | Điều cần xác minh |
| --- | --- |
| Gold không đổi | User-Agent không khớp, endpoint/schema khác, HTTP 304/cache, script chưa tải, MITM không chạy, SDK từ chối chữ ký |
| UI có Gold nhưng gửi không được | Backend không cấp quyền, giới hạn duration/size hoặc codec; không phải bằng chứng Gold server |
| Clip vẫn ngắn | App không đọc các cờ/alias này, bản build giới hạn, hoặc server kiểm soát duration |
| Không có tiếng | Quyền microphone iOS, audio session/track/codec, app/server chưa hỗ trợ; script không cấp quyền OS |
| Firebase không đổi | Chỉ có `NO_CHANGE`/body thiếu entries: script chủ động giữ nguyên để không phá snapshot; chờ app fetch đầy đủ, không nới guard |
| Photobooth/AI không xuất hiện | Chọn LocketLocal.module và làm theo LOCAL.md; chưa chứng minh catalog/capture tương thích bản app |
| App khác lỗi mạng | Tắt cấu hình thử/MITM ngay; hostname chung không cô lập TLS theo app |

## Cập nhật repository và kiểm tra tính toàn vẹn

Repository cá nhân: [dovandat2006-beep/LocketGoldv2](https://github.com/dovandat2006-beep/LocketGoldv2). Chỉ đưa nguồn, tài liệu, test và manifest lên GitHub; không đưa `.lab-tls`, media, profile, private key, token hoặc log. Nếu dùng Git, kiểm tra `git diff --cached` trước commit/push. Repo private nên dùng file local; không nhúng PAT vào Raw URL.

Runtime được publish trước để lấy commit SHA, sau đó module được pin tới đúng SHA chứa script đã kiểm tra. Module có comment SHA-256 để đối chiếu; đó không phải SRI tự động của Shadowrocket. Khi sửa source cần review và kiểm thử lại, tạo baseline mới sau review, publish source mới rồi cập nhật pin; không dùng URL `main` để tránh bước này. Manifest kiểm tra toàn bộ file nguồn, không tự cập nhật baseline.

## Nguồn và giới hạn

Cơ chế/định danh/tên config được nghiên cứu từ [module bạn cung cấp tại commit 9b750709](https://github.com/nghhoag05-art/Locket-60s-AI/tree/9b750709f83f3eacb7e380470f7f585addcfdb95), đặc biệt response RevenueCat và các khóa camera/video. Mã xử lý ở đây được viết gọn riêng, không vendor script, asset hoặc loader của nguồn đó. Không chạy mã nguồn tham khảo để kiểm thử.

Tài liệu nền: [RevenueCat CustomerInfo](https://www.revenuecat.com/docs/customers/customer-info), [Trusted Entitlements](https://www.revenuecat.com/docs/customers/trusted-entitlements) và [tài liệu cộng đồng Shadowrocket](https://github.com/LOWERTOP/Shadowrocket). Bản Locket thực tế chưa được quan sát; endpoint, User-Agent và config có thể thay đổi. Không tuyên bố Gold chính thức hoặc tính năng thực tế hoạt động dựa vào fixture.
