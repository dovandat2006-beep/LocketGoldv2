"""Private LAN image processing. Photos/results stay in RAM; no cloud AI calls."""
import argparse
import base64
import binascii
import hmac
import http.client
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import io
import ipaddress
import json
from pathlib import Path
import re
import secrets
import socket
import ssl
import threading
import time
from urllib.parse import urlsplit
import warnings

from PIL import Image, ImageDraw, ImageOps, UnidentifiedImageError
from model import LocalAI, PROMPTS

ORIGIN = "https://locket-local.test:9443"
SOURCE_HOSTS = {"firebasestorage.googleapis.com", "storage.googleapis.com", "cdn.locketcamera.com"}
COMPOSE_PRESETS = {"local_pb_strip4", "local_pb_grid4"}
MAX_IMAGE_BYTES = 4 * 1024 * 1024
MAX_JSON_BYTES = 12 * 1024 * 1024
Image.MAX_IMAGE_PIXELS = 8_000_000


class InputError(Exception):
    pass


def strict_json(raw):
    def pairs(items):
        result = {}
        for key, value in items:
            if key in result:
                raise InputError("Duplicate JSON key")
            result[key] = value
        return result
    def invalid_number(value):
        raise InputError("Invalid number")
    try:
        value = json.loads(raw, object_pairs_hook=pairs, parse_constant=invalid_number)
    except (ValueError, UnicodeError, RecursionError) as error:
        raise InputError("Invalid JSON") from error
    if not isinstance(value, dict):
        raise InputError("JSON object required")
    return value


class PinnedHTTPSConnection(http.client.HTTPSConnection):
    def connect(self):
        records = socket.getaddrinfo(self.host, 443, type=socket.SOCK_STREAM)
        addresses = [record[4][0] for record in records]
        if not addresses or any(not ipaddress.ip_address(address).is_global for address in addresses):
            raise InputError("Non-public source address")
        # Connect to the validated IP, then validate TLS against the original hostname.
        connection = socket.create_connection((addresses[0], 443), self.timeout)
        try:
            self.sock = self._context.wrap_socket(connection, server_hostname=self.host)
        except Exception:
            connection.close()
            raise


def download_source(url):
    if not isinstance(url, str) or len(url) > 4096 or re.search(r"\s", url):
        raise InputError("Invalid source URL")
    try:
        parsed = urlsplit(url)
        valid = parsed.scheme == "https" and parsed.hostname in SOURCE_HOSTS and \
            not parsed.username and not parsed.password and not parsed.fragment and parsed.port in (None, 443)
    except ValueError as error:
        raise InputError("Invalid source URL") from error
    if not valid:
        raise InputError("Source host not allowed")
    path = parsed.path or "/"
    if parsed.query:
        path += "?" + parsed.query
    connection = PinnedHTTPSConnection(parsed.hostname, timeout=10, context=ssl.create_default_context())
    try:
        connection.request("GET", path, headers={"Accept": "image/png,image/jpeg,image/webp"})
        response = connection.getresponse()
        if response.status != 200:
            raise InputError("Source unavailable; redirects are not followed")
        data = response.read(MAX_IMAGE_BYTES + 1)
        if len(data) > MAX_IMAGE_BYTES:
            raise InputError("Source image too large")
        return data
    finally:
        connection.close()


def decode_image(raw):
    if not isinstance(raw, bytes) or not raw or len(raw) > MAX_IMAGE_BYTES:
        raise InputError("Invalid image size")
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(io.BytesIO(raw)) as image:
                if image.format not in {"PNG", "JPEG", "WEBP"} or getattr(image, "n_frames", 1) != 1:
                    raise InputError("Unsupported image")
                if min(image.size) < 16 or image.width * image.height > Image.MAX_IMAGE_PIXELS:
                    raise InputError("Invalid image dimensions")
                image.load()
                rotated = ImageOps.exif_transpose(image).convert("RGBA")
                clean = Image.new("RGB", rotated.size, "white")
                clean.paste(rotated, mask=rotated.getchannel("A"))
                return clean
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError,
            Image.DecompressionBombWarning) as error:
        raise InputError("Invalid image") from error


def inputs(data):
    keys = set(data) - {"presetId"}
    if len(keys) != 1 or not keys <= {"imageUrl", "imageUrls", "imageBase64", "imagesBase64"}:
        raise InputError("Exactly one image source field is required")
    key = next(iter(keys))
    values = data[key] if key in {"imageUrls", "imagesBase64"} else [data[key]]
    if not isinstance(values, list) or not 1 <= len(values) <= 4:
        raise InputError("One to four images required")
    result = []
    for value in values:
        if not isinstance(value, str):
            raise InputError("Invalid image source")
        if key in {"imageUrl", "imageUrls"}:
            raw = download_source(value)
        else:
            try:
                raw = base64.b64decode(value, validate=True)
            except (binascii.Error, ValueError) as error:
                raise InputError("Invalid image encoding") from error
        result.append(decode_image(raw))
    return result


def compose(images, preset):
    if preset not in COMPOSE_PRESETS or len(images) != 4:
        raise InputError("Photobooth requires four images; a single photo is never repeated")
    if preset == "local_pb_strip4":
        canvas = Image.new("RGB", (576, 1720), "#f8f4ec")
        slots = [(24, 24 + index * 408, 528, 384) for index in range(4)]
        ImageDraw.Draw(canvas).text((24, 1672), "PERSONAL / FOUR SHOTS", fill="#292720")
    else:
        canvas = Image.new("RGB", (1080, 1080), "#f8f4ec")
        slots = [(24 + (index % 2) * 524, 24 + (index // 2) * 524, 508, 508) for index in range(4)]
    for image, (x, y, width, height) in zip(images, slots):
        canvas.paste(ImageOps.fit(image, (width, height)), (x, y))
    return canvas


class OutputStore:
    def __init__(self):
        self.items = {}
        self.lock = threading.Lock()
        self.stopped = threading.Event()
        self.cleaner = threading.Thread(target=self._clean, daemon=True)
        self.cleaner.start()

    def prune(self):
        now = time.monotonic()
        with self.lock:
            self.items = {key: value for key, value in self.items.items() if value[0] > now}

    def _clean(self):
        while not self.stopped.wait(2):
            self.prune()

    def put(self, raw):
        self.prune()
        with self.lock:
            if len(self.items) >= 4 or sum(len(value[1]) for value in self.items.values()) + len(raw) > 16 * 1024 * 1024:
                raise InputError("Output capacity reached")
            key = secrets.token_urlsafe(32)
            self.items[key] = (time.monotonic() + 120, raw)
        return ORIGIN + "/output/" + key + ".png"

    def get(self, key):
        self.prune()
        with self.lock:
            item = self.items.get(key)
            return item[1] if item else None

    def close(self):
        self.stopped.set()
        self.cleaner.join(timeout=3)
        with self.lock:
            self.items.clear()


class PrivateServer(ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 8

    def __init__(self, address, token, ai=None):
        if not re.fullmatch(r"[A-Za-z0-9_-]{43}", token):
            raise ValueError("A private 32-byte access token is required")
        ip = ipaddress.ip_address(address[0])
        if address[0] != "127.0.0.1" and not any(ip in block for block in (
                ipaddress.ip_network("10.0.0.0/8"), ipaddress.ip_network("172.16.0.0/12"),
                ipaddress.ip_network("192.168.0.0/16"))):
            raise ValueError("Only loopback or an explicit private IPv4 address is allowed")
        self.token = token
        self.ai = ai
        self.processing = threading.BoundedSemaphore(1)
        self.connections = threading.BoundedSemaphore(8)
        self.outputs = OutputStore()
        try:
            super().__init__(address, Handler)
        except Exception:
            self.outputs.close()
            raise

    def process_request(self, request, address):
        if not self.connections.acquire(blocking=False):
            self.shutdown_request(request)
            return
        try:
            super().process_request(request, address)
        except Exception:
            self.connections.release()
            raise

    def process_request_thread(self, request, address):
        try:
            super().process_request_thread(request, address)
        finally:
            self.connections.release()

    def handle_error(self, request, address):
        pass  # Never log source URLs, headers, body, IP address or exception payload.

    def server_close(self):
        super().server_close()
        self.outputs.close()


class Handler(BaseHTTPRequestHandler):
    server_version = "LocketLocal/1.2.0"
    sys_version = ""

    def setup(self):
        super().setup()
        self.connection.settimeout(10)

    def log_message(self, format, *args):
        pass

    def send(self, status, data, content_type="application/json"):
        raw = data if isinstance(data, bytes) else json.dumps(data, separators=(",", ":")).encode()
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Connection", "close")
        self.end_headers()
        self.close_connection = True
        self.wfile.write(raw)

    def valid_host(self):
        return self.headers.get_all("Host") == ["locket-local.test:9443"]

    def authorized(self):
        values = self.headers.get_all("Authorization")
        return values is not None and len(values) == 1 and hmac.compare_digest(
            values[0].encode("utf-8"), ("Bearer " + self.server.token).encode("ascii"))

    def do_GET(self):
        if not self.valid_host():
            return self.send(421, {"error": "local_host_required"})
        match = re.fullmatch(r"/output/([A-Za-z0-9_-]{43})\.png", self.path)
        if match:
            raw = self.server.outputs.get(match[1])
            if raw is None:
                return self.send(404, {"error": "output_expired_or_missing"})
            return self.send(200, raw, "image/png")
        if not self.authorized():
            return self.send(401, {"error": "authentication_required"})
        if self.path != "/health":
            return self.send(404, {"error": "unknown_route"})
        self.send(200, {"local_only": True, "photobooth": True, "ai_loaded": self.server.ai is not None})

    def do_POST(self):
        if not self.valid_host():
            return self.send(421, {"error": "local_host_required"})
        if not self.authorized():
            return self.send(401, {"error": "authentication_required"})
        if self.path not in {"/v1/images/compose", "/v1/images/edit"}:
            return self.send(404, {"error": "unknown_route"})
        lengths = self.headers.get_all("Content-Length")
        if self.headers.get("Transfer-Encoding") or not lengths or len(lengths) != 1 or not lengths[0].isdigit():
            return self.send(400, {"error": "content_length_required"})
        if len(lengths[0]) > 9:
            return self.send(413, {"error": "body_too_large"})
        length = int(lengths[0])
        if not 0 < length <= MAX_JSON_BYTES:
            return self.send(413, {"error": "body_too_large"})
        if self.headers.get_content_type() != "application/json":
            return self.send(415, {"error": "json_required"})
        if not self.server.processing.acquire(blocking=False):
            return self.send(503, {"error": "local_processor_busy"})
        try:
            raw = self.rfile.read(length)
            if len(raw) != length:
                raise InputError("Incomplete body")
            data = strict_json(raw)
            preset = data.get("presetId")
            if not isinstance(preset, str):
                raise InputError("Preset ID required")
            editing = self.path.endswith("/edit")
            if editing and preset not in PROMPTS or not editing and preset not in COMPOSE_PRESETS:
                raise InputError("Unsupported preset")
            if editing and self.server.ai is None:
                return self.send(503, {"error": "local_ai_not_loaded"})
            images = inputs(data)
            if editing:
                if len(images) != 1:
                    raise InputError("One AI input image required")
                result = self.server.ai.edit(images[0], preset)
            else:
                result = compose(images, preset)
            output = io.BytesIO()
            clean = Image.new("RGB", result.size)
            clean.paste(result.convert("RGB"))
            clean.save(output, format="PNG")
            url = self.server.outputs.put(output.getvalue())
            self.send(200, {"outputUrl": url, "local_only": True, "expiresIn": 120})
        except InputError:
            self.send(400, {"error": "invalid_image_request"})
        except (OSError, TimeoutError, ValueError):
            self.send(502, {"error": "local_processing_failed"})
        except Exception:
            self.send(503, {"error": "local_processing_unavailable"})
        finally:
            self.server.processing.release()

    def do_OPTIONS(self):
        self.send(405, {"error": "method_not_allowed"})


def main():
    root = Path(__file__).resolve().parent.parent
    state = root / ".local-ai"
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--photobooth-only", action="store_true")
    options = parser.parse_args()
    token_file = state / "access-token"
    if token_file.is_symlink() or token_file.stat().st_mode & 0o077:
        raise RuntimeError("Private token file must have owner-only permissions")
    token = token_file.read_text().strip()
    ai = None
    if not options.photobooth_only:
        ai = LocalAI(state / "model")  # Do not announce AI readiness if loading fails.
    server = PrivateServer((options.host, 9443), token, ai)
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.minimum_version = ssl.TLSVersion.TLSv1_2
    context.load_cert_chain(str(state / "tls/server.pem"), str(state / "tls/server.key"))
    server.socket = context.wrap_socket(server.socket, server_side=True, do_handshake_on_connect=False)
    print("Private HTTPS processor ready on port 9443. No secrets or image data are logged.", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
