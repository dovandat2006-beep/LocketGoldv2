import base64
import hashlib
import http.client
import io
import json
from pathlib import Path
import socket
import ssl
import subprocess
import sys
import tempfile
import threading
import unittest
from unittest.mock import patch

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "local"))
import model
import server


def png(color="red", metadata=False):
    image = Image.new("RGB", (64, 64), color)
    output = io.BytesIO()
    if metadata:
        exif = Image.Exif()
        exif[270] = "SYNTHETIC_PRIVATE_METADATA"
        image.save(output, format="PNG", exif=exif)
    else:
        image.save(output, format="PNG")
    return output.getvalue()


class ImageTests(unittest.TestCase):
    def test_strict_json(self):
        for raw in [b'{', b'[]', b'{"x":1,"x":2}', b'{"x":NaN}', b'{"x":Infinity}']:
            with self.subTest(raw=raw), self.assertRaises(server.InputError):
                server.strict_json(raw)
        self.assertEqual(server.strict_json(b'{"ok":true}'), {"ok": True})

    def test_decode_strips_metadata(self):
        image = server.decode_image(png(metadata=True))
        self.assertEqual(image.mode, "RGB")
        self.assertFalse(image.info)
        self.assertFalse(image.getexif())

    def test_invalid_images(self):
        gif = io.BytesIO()
        Image.new("RGB", (32, 32)).save(gif, format="GIF")
        for raw in [b'', b'not an image', gif.getvalue(), b'x' * (server.MAX_IMAGE_BYTES + 1)]:
            with self.subTest(length=len(raw)), self.assertRaises(server.InputError):
                server.decode_image(raw)

    def test_formats(self):
        for format in ["PNG", "JPEG", "WEBP"]:
            with self.subTest(format=format):
                output = io.BytesIO()
                Image.new("RGB", (64, 48), "blue").save(output, format=format)
                self.assertEqual(server.decode_image(output.getvalue()).size, (64, 48))

    def test_four_shot_order(self):
        colors = ["red", "green", "blue", "yellow"]
        images = [Image.new("RGB", (64, 64), color) for color in colors]
        strip = server.compose(images, "local_pb_strip4")
        grid = server.compose(images, "local_pb_grid4")
        self.assertEqual(strip.size, (576, 1720))
        self.assertEqual(grid.size, (1080, 1080))
        for index, source in enumerate(images):
            self.assertEqual(strip.getpixel((280, 200 + index * 408)), source.getpixel((0, 0)))
            self.assertEqual(grid.getpixel((250 + index % 2 * 524, 250 + index // 2 * 524)), source.getpixel((0, 0)))

    def test_one_photo_is_not_repeated(self):
        with self.assertRaises(server.InputError):
            server.compose([Image.new("RGB", (64, 64))], "local_pb_strip4")

    def test_input_contract(self):
        raw = base64.b64encode(png()).decode()
        self.assertEqual(len(server.inputs({"presetId": "x", "imageBase64": raw})), 1)
        self.assertEqual(len(server.inputs({"presetId": "x", "imagesBase64": [raw] * 4})), 4)
        for data in [{}, {"imageBase64": "!!!"}, {"imagesBase64": []},
                     {"imagesBase64": [raw] * 5}, {"imagesBase64": [None]},
                     {"imageBase64": raw, "imageUrl": "https://example.com/x"},
                     {"imageBase64": raw, "token": "unwanted"}]:
            with self.subTest(keys=list(data)), self.assertRaises(server.InputError):
                server.inputs(data)

    def test_source_url_restrictions_without_network(self):
        urls = ["http://storage.googleapis.com/x", "https://evil.example/x",
                "https://storage.googleapis.com.evil.example/x", "https://user@storage.googleapis.com/x",
                "https://storage.googleapis.com:444/x", "https://storage.googleapis.com/x#fragment",
                "https://storage.googleapis.com/x\n", "https://127.0.0.1/x"]
        with patch("socket.create_connection", side_effect=AssertionError("Unexpected connection")):
            for url in urls:
                with self.subTest(url=url), self.assertRaises(server.InputError):
                    server.download_source(url)

    def test_dns_rebinding_guard(self):
        for address in ["127.0.0.1", "10.0.0.1", "169.254.169.254", "192.168.1.1", "::1"]:
            with self.subTest(address=address), patch("socket.getaddrinfo", return_value=[
                    (socket.AF_INET, socket.SOCK_STREAM, 6, "", (address, 443))]), \
                    patch("socket.create_connection", side_effect=AssertionError("Unsafe connect")):
                connection = server.PinnedHTTPSConnection("storage.googleapis.com", timeout=1)
                with self.assertRaises(server.InputError):
                    connection.connect()

    def test_redirect_is_not_followed(self):
        class Response:
            status = 302
        class Connection:
            def __init__(self, *args, **kwargs): pass
            def request(self, *args, **kwargs): pass
            def getresponse(self): return Response()
            def close(self): pass
        with patch.object(server, "PinnedHTTPSConnection", Connection), self.assertRaises(server.InputError):
            server.download_source("https://storage.googleapis.com/synthetic.png")

    def test_memory_store_capacity_expiry_and_shutdown(self):
        store = server.OutputStore()
        try:
            urls = [store.put(png()) for _ in range(4)]
            key = urls[0].rsplit("/", 1)[1][:-4]
            self.assertEqual(store.get(key), png())
            with self.assertRaises(server.InputError): store.put(png())
            with store.lock:
                store.items[key] = (0, png())
            self.assertIsNone(store.get(key))
        finally:
            store.close()
        self.assertFalse(store.items)

    def test_model_integrity(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            data = root / "weights.safetensors"
            data.write_bytes(b'synthetic-not-a-real-model')
            manifest = root / "manifest.json"
            manifest.write_text(json.dumps({"files": [{"path": data.name, "size": data.stat().st_size,
                "sha256": hashlib.sha256(data.read_bytes()).hexdigest()}]}))
            model_dir = root / "model"
            model_dir.mkdir()
            data.rename(model_dir / data.name)
            with patch.object(model, "MANIFEST", manifest):
                model.verify_model(model_dir)
                (model_dir / "extra.py").write_text("unwanted")
                with self.assertRaises(ValueError): model.verify_model(model_dir)
                (model_dir / "extra.py").unlink()
                (model_dir / data.name).write_bytes(b'tampered')
                with self.assertRaises(ValueError): model.verify_model(model_dir)

    def test_bind_and_token(self):
        for host in ["0.0.0.0", "8.8.8.8", "169.254.169.254"]:
            with self.subTest(host=host), self.assertRaises(ValueError):
                server.PrivateServer((host, 0), "A" * 43)
        with self.assertRaises(ValueError): server.PrivateServer(("127.0.0.1", 0), "weak")


class HTTPTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        directory = Path(cls.temp.name)
        cls.directory = directory
        config = str(ROOT / "local/tls.cnf")
        commands = [
            ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1", "-sha256", "-config", config,
             "-extensions", "root_ca", "-subj", "/CN=Synthetic Test CA", "-keyout", "root.key", "-out", "root.pem"],
            ["req", "-new", "-newkey", "rsa:2048", "-nodes", "-config", config,
             "-subj", "/CN=locket-local.test", "-keyout", "server.key", "-out", "server.csr"],
            ["x509", "-req", "-days", "1", "-sha256", "-in", "server.csr", "-CA", "root.pem", "-CAkey", "root.key",
             "-CAcreateserial", "-extfile", config, "-extensions", "local_server", "-out", "server.pem"],
        ]
        for command in commands:
            subprocess.run(["openssl"] + command, cwd=directory, check=True,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        class FakeAI:
            def edit(self, image, preset): return ImageOps.invert(image)
        cls.server = server.PrivateServer(("127.0.0.1", 0), "A" * 43, FakeAI())
        tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        tls.load_cert_chain(str(directory / "server.pem"), str(directory / "server.key"))
        cls.server.socket = tls.wrap_socket(cls.server.socket, server_side=True, do_handshake_on_connect=False)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.thread.join(timeout=3)
        cls.server.server_close()
        cls.temp.cleanup()

    def request(self, path, body=None, auth=True, host="locket-local.test:9443", raw=None):
        context = ssl.create_default_context(cafile=str(self.directory / "root.pem"))
        outer = self
        class Connection(http.client.HTTPSConnection):
            def connect(self):
                connection = socket.create_connection(("127.0.0.1", outer.server.server_port), timeout=3)
                self.sock = context.wrap_socket(connection, server_hostname="locket-local.test")
        connection = Connection("locket-local.test", timeout=3)
        headers = {"Host": host, "Content-Type": "application/json"}
        if auth: headers["Authorization"] = "Bearer " + "A" * 43
        payload = raw if raw is not None else json.dumps(body).encode() if body is not None else None
        try:
            connection.request("POST" if payload is not None else "GET", path, payload, headers)
            response = connection.getresponse()
            return response.status, dict(response.getheaders()), response.read()
        finally:
            connection.close()

    def test_auth_and_host(self):
        self.assertEqual(self.request("/health", auth=False)[0], 401)
        self.assertEqual(self.request("/health", host="evil.example")[0], 421)
        status, headers, raw = self.request("/health")
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(raw), {"local_only": True, "photobooth": True, "ai_loaded": True})
        self.assertEqual(headers["Cache-Control"], "no-store")

    def test_compose_https_and_readback(self):
        images = [base64.b64encode(png(color, True)).decode() for color in ["red", "green", "blue", "yellow"]]
        status, _, raw = self.request("/v1/images/compose", {"presetId": "local_pb_grid4", "imagesBase64": images})
        self.assertEqual(status, 200)
        result = json.loads(raw)
        self.assertTrue(result["local_only"])
        output_path = result["outputUrl"].split(":9443", 1)[1]
        status, headers, raw = self.request(output_path, auth=False)
        self.assertEqual(status, 200)
        self.assertEqual(headers["Content-Type"], "image/png")
        with Image.open(io.BytesIO(raw)) as image:
            self.assertEqual(image.size, (1080, 1080))
            self.assertFalse(image.getexif())
            self.assertEqual(image.getpixel((250, 250)), (255, 0, 0))
        key = output_path.rsplit("/", 1)[1][:-4]
        with self.server.outputs.lock:
            self.server.outputs.items[key] = (0, raw)
        self.assertEqual(self.request(output_path, auth=False)[0], 404)

    def test_edit_contract_with_fake_model(self):
        data = {"presetId": "local_ai_ink", "imageBase64": base64.b64encode(png()).decode()}
        status, _, raw = self.request("/v1/images/edit", data)
        self.assertEqual(status, 200)
        output_path = json.loads(raw)["outputUrl"].split(":9443", 1)[1]
        image_raw = self.request(output_path, auth=False)[2]
        with Image.open(io.BytesIO(image_raw)) as image:
            self.assertEqual(image.getpixel((0, 0)), (0, 255, 255))
        # This test proves the HTTP contract only; smoke_ai.py proves actual inference separately.

    def test_invalid_and_missing_model(self):
        self.assertEqual(self.request("/v1/images/edit", raw=b'{')[0], 400)
        self.assertEqual(self.request("/v1/images/edit", {"presetId": []})[0], 400)
        self.assertEqual(self.request("/v1/images/edit", {"presetId": "unknown"})[0], 400)
        ai = self.server.ai
        self.server.ai = None
        try:
            self.assertEqual(self.request("/v1/images/edit", {"presetId": "local_ai_ink"})[0], 503)
        finally:
            self.server.ai = ai

    def test_busy_and_unknown_routes(self):
        self.server.processing.acquire()
        try:
            self.assertEqual(self.request("/v1/images/edit", {"presetId": "local_ai_ink"})[0], 503)
        finally:
            self.server.processing.release()
        self.assertEqual(self.request("/upload", {})[0], 404)
        self.assertEqual(self.request("/health?token=synthetic")[0], 404)


if __name__ == "__main__":
    unittest.main()
