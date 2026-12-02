"""Explicit setup only: download pinned model data or create private LAN TLS files."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import secrets
import shutil
import subprocess
import urllib.request

ROOT = Path(__file__).resolve().parent.parent
STATE = ROOT / ".local-ai"


def file_digest(path):
    digest = hashlib.sha256()
    with path.open("rb") as source:
        for chunk in iter(lambda: source.read(4 * 1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def download_model():
    manifest = json.loads((ROOT / "local/model-manifest.json").read_text())
    destination = STATE / "model"
    destination.mkdir(parents=True, exist_ok=True, mode=0o700)
    missing_size = sum(entry["size"] for entry in manifest["files"]
                       if not (destination / entry["path"]).is_file())
    if shutil.disk_usage(destination).free < missing_size + 2 * 1024 ** 3:
        raise RuntimeError("Not enough free space for model and safety margin")
    for entry in manifest["files"]:
        target = destination / entry["path"]
        target.parent.mkdir(parents=True, exist_ok=True)
        if target.is_symlink() or destination.resolve() not in target.resolve().parents:
            raise ValueError("Unsafe model destination")
        if target.is_file():
            digest = file_digest(target)
            if digest == entry["sha256"]:
                continue
            raise RuntimeError("Existing model file failed integrity; inspect it before replacing")
        part = target.with_name(target.name + ".part")
        if part.is_symlink():
            raise ValueError("Unsafe partial download")
        offset = part.stat().st_size if part.exists() else 0
        headers = {"User-Agent": "Locket-Personal-Local-Setup/1.2.0"}
        if offset:
            headers["Range"] = "bytes={}-".format(offset)
        url = "https://huggingface.co/{}/resolve/{}/{}".format(
            manifest["repository"], manifest["revision"], entry["path"])
        print("Downloading model data:", entry["path"], flush=True)
        with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=45) as response:
            resume = offset and response.status == 206
            with part.open("ab" if resume else "wb") as output:
                count = offset if resume else 0
                while True:
                    chunk = response.read(1024 * 1024)
                    if not chunk:
                        break
                    count += len(chunk)
                    if count > entry["size"]:
                        raise RuntimeError("Unexpected model download size")
                    output.write(chunk)
        if part.stat().st_size != entry["size"] or file_digest(part) != entry["sha256"]:
            raise RuntimeError("Model download failed SHA-256 verification")
        part.replace(target)
    from model import verify_model
    verify_model(destination)
    print("Model data ready; all SHA-256 checks passed. No inference service was called.")


def initialize():
    STATE.mkdir(mode=0o700, exist_ok=True)
    if STATE.is_symlink():
        raise ValueError("Private state directory must not be a symlink")
    STATE.chmod(0o700)
    token = STATE / "access-token"
    if not token.exists():
        descriptor = os.open(str(token), os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(descriptor, "w") as output:
            output.write(secrets.token_urlsafe(32) + "\n")
    tls = STATE / "tls"
    # Refuse to overwrite any existing certificate/key material.
    tls.mkdir(mode=0o700)
    config = ROOT / "local/tls.cnf"
    commands = [
        ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "7", "-sha256",
         "-config", str(config), "-extensions", "root_ca", "-subj", "/CN=Locket Local Private CA",
         "-keyout", str(tls / "root.key"), "-out", str(tls / "root.pem")],
        ["req", "-new", "-newkey", "rsa:2048", "-nodes", "-config", str(config),
         "-subj", "/CN=locket-local.test", "-keyout", str(tls / "server.key"), "-out", str(tls / "server.csr")],
        ["x509", "-req", "-days", "7", "-sha256", "-in", str(tls / "server.csr"),
         "-CA", str(tls / "root.pem"), "-CAkey", str(tls / "root.key"), "-CAcreateserial",
         "-CAserial", str(tls / "root.srl"),
         "-extfile", str(config), "-extensions", "local_server", "-out", str(tls / "server.pem")],
        ["x509", "-in", str(tls / "root.pem"), "-outform", "der", "-out", str(tls / "root.cer")],
    ]
    for command in commands:
        subprocess.run(["openssl"] + command, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for key in tls.glob("*.key"):
        key.chmod(0o600)
    print("Private token and LAN certificates ready in .local-ai/. Secrets were not printed.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["init", "download-model"])
    options = parser.parse_args()
    if options.action == "init":
        initialize()
    else:
        download_model()
