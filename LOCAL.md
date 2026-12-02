# Photobooth + AI trên máy riêng — 1.2.1

Bản 1.2.1 sửa route project Firebase dạng số và bật ba gate mở bộ lọc cùng catalog. Từ bản 1.2.0 chỉ cần cập nhật URL module/script và kiểm tra token vẫn được giữ; không tạo lại CA, venv hoặc tải lại model. UI trên iPhone vẫn chưa được xác nhận.

Bạn đã chọn phương án 3: xử lý trên máy riêng, không gọi dịch vụ AI cloud. Backend chạy trên Mac, **không chạy model trong Shadowrocket/iPhone**. Mac phải đang bật, server đang chạy và iPhone cùng mạng riêng.

## Có gì và chưa chứng minh gì

- Hai preset Photobooth: strip bốn ảnh và grid 2×2. Cần đúng bốn nguồn ảnh; không lấy một ảnh lặp bốn lần rồi báo đã chụp bốn tấm. Có kiểm thử đọc lại pixel để chứng minh thứ tự, bố cục và loại EXIF.
- Hai preset AI: watercolor và ink, dùng SD-Turbo cục bộ đã pin commit `b261bac6fd2cf515557d5d0707481eafa0485ec2`. Model này tạo biến thể phong cách, không bảo đảm giữ chính xác khuôn mặt hoặc chất lượng như dịch vụ chỉnh ảnh chuyên dụng.
- Trọng số FP16 khoảng 2,58 GB; chỉ tải safetensors và các file cấu hình/giấy phép đã liệt kê trong `local/model-manifest.json`. Mọi file được kiểm tra SHA-256. Không tải pipeline Python tùy chỉnh, pickle/ckpt hoặc thực thi script từ repo model.
- Đã cài runtime và model trong `.local-ai/` của workspace này. Máy hiện có Apple Silicon, RAM 8 GB. Model chỉ cho chạy một tác vụ. Profile nhẹ được đặt ở 256×256 và một bước denoise hiệu dụng; thời gian và kết quả thực tế xem [RESULTS.md](tests/RESULTS.md).
- Bản 512 px đã tạo được ảnh tổng hợp bằng model thật, nhưng mất khoảng 112–187 giây. Profile nhẹ 256 px đã tạo được hai ảnh hợp lệ trong khoảng 3,68/1,20 giây; API HTTPS với model thật cũng đã trả ảnh sau khoảng 2,38 giây. Ảnh đen/constant bị từ chối. Đây vẫn không phải bằng chứng AI trong Locket hoạt động.
- UI Locket, `captureCountHint`, việc app gửi bốn URL, cách nhận URL kết quả LAN, TLS trust và thời gian chờ của app đều **chưa kiểm chứng trên iPhone**. Nếu Locket yêu cầu server của họ tải ảnh kết quả, URL LAN sẽ không dùng được; không tự mở tunnel/public endpoint để chữa lỗi.

## Phạm vi dữ liệu

Ảnh được decode/ghép/suy luận trong bộ nhớ, không được mã backend ghi ra file. Ảnh kết quả nằm trong RAM tối đa khoảng 122 giây (TTL 120 giây, dọn mỗi 2 giây), tối đa bốn kết quả/16 MiB. Không có access log, analytics hoặc API cloud. macOS có thể dùng swap; đây không phải bảo đảm dữ liệu không bao giờ nằm trên đĩa ở tầng hệ điều hành.

API riêng hỗ trợ ảnh base64 nên có thể thử hoàn toàn offline bằng nội dung tổng hợp. Adapter Locket hiện nhận **URL ảnh do app cung cấp** và backend chỉ tải qua HTTPS từ `firebasestorage.googleapis.com`, `storage.googleapis.com`, `cdn.locketcamera.com`. Đó có thể là ảnh app đã upload vào hạ tầng Locket trước đó. Chọn xử lý AI cục bộ không làm mọi luồng mạng/capture/upload của chính Locket trở thành offline.

Không chuyển Authorization/Cookie/token Locket, user ID hoặc prompt tự do tới backend. Chỉ chuyển preset riêng và URL nguồn đã chọn, kèm token kết nối riêng. Model dùng prompt cố định trên Mac. Runtime model bật `HF_HUB_OFFLINE`, `TRANSFORMERS_OFFLINE`, tắt telemetry, chỉ load file local. Script chỉ POST tới `https://locket-local.test:9443`; không lấy endpoint từ request.

Khi image hook **được chạy**, lỗi cấu hình, schema, model, mạng hoặc timeout đều trả lỗi tổng hợp, không chủ động chuyển request sang AI cloud. Điều này không bảo vệ được trường hợp Shadowrocket không chạy hook, MITM chưa bật, host bỏ qua script vì body vượt ngưỡng 64 KiB, app đổi endpoint hoặc module bị tắt. Không dùng ảnh nhạy cảm để thử. Không tuyên bố kiểm soát toàn bộ traffic của app.

## 0. Mở đúng thư mục dự án

Tất cả lệnh bên dưới phải chạy tại thư mục chứa `package.json`, `local/` và `scripts/`. Terminal ở `~` đang đứng tại home; xem repository trong trình duyệt không tải mã về máy.

Nếu dự án đã có: gõ `cd ` (có dấu cách), kéo thư mục dự án từ Finder vào Terminal, nhấn Enter rồi kiểm tra:

```sh
pwd
ls package.json local/requirements.lock local/setup.py
```

Chỉ tiếp tục khi cả ba file được liệt kê. Nếu chưa có repository, chạy từng bước sau, dừng khi có lỗi:

```sh
git clone https://github.com/dovandat2006-beep/LocketGoldv2.git
cd LocketGoldv2
ls package.json local/requirements.lock local/setup.py
```

Lỗi `File not found: local/requirements.lock` hoặc `can't open file .../local/setup.py` thường là chưa vào đúng thư mục. Nếu đúng dự án đã có `.local-ai/venv/bin/python`, `.local-ai/model/model_index.json` và `.local-ai/tls/server.pem`, chuyển thẳng tới **mục 3 — Chạy backend**, không cần tạo lại môi trường hoặc tải model.

## 1. Runtime trên Mac

Trong workspace này đã có `.local-ai/venv` và model. Nếu cài mới: cần Python 3.10/3.11 ARM64, OpenSSL và `uv` (hoặc pip trong venv). Không đổi Python hệ thống. Không dùng API key OpenAI, token Locket hoặc Hugging Face để chạy model công khai này.

```sh
uv --cache-dir .local-ai/uv-cache venv --python 3.10 .local-ai/venv
uv --cache-dir .local-ai/uv-cache pip install --python .local-ai/venv/bin/python --require-hashes --only-binary :all: -r local/requirements.lock
.local-ai/venv/bin/python local/setup.py download-model
```

Mỗi dependency/transitive dependency đã pin phiên bản và hash trong lock. Model download là bước cài đặt chủ động, có Internet và metadata tải file thông thường; **suy luận không gọi Hugging Face**. File tải dở `.part` có thể tiếp tục; file có sẵn sai hash sẽ bị từ chối, không tự ghi đè. Giấy phép model nằm trong thư mục model và [bản gốc đã pin](https://huggingface.co/stabilityai/sd-turbo/blob/b261bac6fd2cf515557d5d0707481eafa0485ec2/LICENSE.md); đây là dự án cá nhân, không tái cấp phép trọng số.

## 2. Token và TLS riêng

Workspace này đã được tạo `.local-ai/access-token` và `.local-ai/tls/`. **Không chạy lại init nếu TLS đã tồn tại**; chương trình từ chối ghi đè khóa. Chỉ khi cài mới:

```sh
python3 local/setup.py init
```

Token riêng dài 43 ký tự, file chỉ owner đọc được. Tự mở file đó trên máy và nhập vào tham số module trên iPhone; không gửi vào chat, issue, Git hoặc URL Raw. Không in token ra log. Tắt đồng bộ iCloud của cấu hình/parameters nếu cần giữ token cục bộ.

Chỉ AirDrop file certificate công khai `.local-ai/tls/root.cer` sang iPhone. Cài profile và bật tin cậy tại Settings → General → About → Certificate Trust Settings. Đối chiếu fingerprint bằng:

```sh
openssl x509 -in .local-ai/tls/root.pem -noout -fingerprint -sha256
```

CA này chỉ dành cho upstream HTTPS riêng `locket-local.test`, khác CA Shadowrocket dùng MITM. Không chuyển `root.key`, `server.key`, file token hoặc p12. Certificate có hạn 7 ngày; khi hết hạn cần tạo lại riêng và cập nhật profile, không tắt kiểm tra TLS.

## 3. Chạy backend

Thay `192.168.1.10` bằng IP LAN thực của Mac:

```sh
npm run local -- --host 192.168.1.10
```

Model được load và kiểm tra trước khi báo ready. Nếu chưa có MPS/model hợp lệ, chương trình dừng, không giả AI thành công. Chỉ ghép Photobooth có thể chạy mà không load model:

```sh
npm run local -- --host 192.168.1.10 --photobooth-only
```

Server mặc định chỉ bind `127.0.0.1`; cho iPhone phải dùng IP LAN cụ thể. Không cho phép bind `0.0.0.0`, public IP hoặc link-local. Không mở cổng router, VPN tunnel, proxy ngoài, ngrok/Cloudflare hoặc public hosting. Firewall chỉ cho thiết bị thử trong LAN truy cập TCP 9443. Ctrl+C dừng backend và xóa output RAM.

## 4. Cấu hình iPhone

1. Chọn **LocketLocal.module** thay cho Locket.module/LocketLab.module. Đây là bản đầy đủ gồm Gold client, cấu hình video và catalog local; không bật nhiều bản Locket cùng lúc vì các response hook Firebase có thể xung đột.
2. Trong cấu hình thử riêng, thêm Host mapping `locket-local.test = 192.168.1.10` (IP Mac). Chọn DIRECT, không proxy. Nếu HTTP client của bản Shadowrocket không dùng Host mapping này, cần DNS nội bộ do bạn kiểm soát; không sửa sang public/tunnel.
3. Nhập Raw URL `LocketLocal.module` từ commit đầy đủ trên repo của bạn. Script phải trỏ về commit cố định của chính repo đó. Vào Edit Parameters và thay `token=UNCONFIGURED` bằng token riêng của Mac. Bản Raw công khai không có secret.
4. Bật HTTPS Decryption và CA Shadowrocket của chính bạn cho bốn hostname trong module. Hostname chung RevenueCat/Firebase vẫn có rủi ro TLS với app khác như đã chấp nhận; chỉ dùng cấu hình thử và tắt khi dùng app khác. **Không thêm `locket-local.test` vào MITM**, để script và iPhone xác minh trực tiếp TLS của backend riêng.
5. Đóng/mở Locket và kiểm tra catalog nhóm “Xử lý trên Mac”. Nhìn thấy catalog chưa chứng minh capture/AI/Photobooth đã chạy. Thử nội dung tổng hợp không nhạy cảm và ghi từng kết quả vào [IOS-CHECKLIST.md](tests/IOS-CHECKLIST.md).

Adapter hỗ trợ body trực tiếp hoặc Firebase callable `data`, các alias URL ảnh đã biết và preset ID riêng. Unknown schema/preset bị từ chối trong hook để không chọn sai ảnh. Photobooth đòi bốn URL thật; nếu Locket chỉ gửi một URL thì trả lỗi, không tạo thành công giả.

## 5. Kiểm thử có bằng chứng

```sh
npm test
npm run test:local
npm run test:ai
npm run verify
```

`test:local` dùng ảnh tổng hợp, HTTPS loopback và fake model **chỉ để kiểm tra hợp đồng HTTP**; có kiểm tra auth, metadata, bố cục/pixel, expiry, giới hạn, SSRF/redirect và integrity. `test:ai` load model thật và tạo ảnh ngôi nhà tổng hợp trong khi socket outbound Python bị chặn; lưu proof tổng hợp vào `.local-ai/proof/`. Test AI cần quyền Metal GPU ngoài sandbox và có thể chậm trên máy 8 GB. Không chạy song song với tác vụ nặng.

Ngân sách image hook hiện tại: HTTP local 50 giây, watchdog 55 giây, script 60 giây. Nếu model lâu hơn, hook báo timeout; tác vụ trên Mac có thể còn chạy và chiếm semaphore tới khi xong. Không trả ảnh đầu vào rồi báo đã tạo AI. Chưa chứng minh budget này tương thích timeout của app Locket; xem kết quả đo thực tế trước khi dùng.

Output URL chứa capability token ngẫu nhiên 256 bit, chỉ dùng trong LAN và tự hết hạn. Bất kỳ thiết bị LAN nào biết URL có thể đọc ảnh trong thời gian tồn tại; không chia sẻ URL. Không có endpoint liệt kê ảnh. Backend không nhận prompt, overlay URL hoặc model tùy ý từ client.

## Gỡ bỏ

Tắt module/MITM và dừng server. Gỡ Host mapping, token trong parameters và CA backend đã tạo riêng khi không còn dùng. Xóa `.local-ai/` nếu muốn gỡ runtime/model/secret/proof; kiểm tra trước vì không có backup trong Git. Dữ liệu cấu hình của Locket có thể còn cache sau khi tắt module, không xóa dữ liệu app chỉ để ép refresh.
