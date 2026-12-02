"""Real inference proof with a synthetic picture, while Python outbound sockets are blocked."""
import json
from pathlib import Path
import socket
import time
from unittest.mock import patch

from PIL import Image, ImageDraw, ImageChops, ImageOps
from model import LocalAI, PROMPTS


def main():
    root = Path(__file__).resolve().parent.parent
    proof = root / ".local-ai/proof"
    proof.mkdir(parents=True, exist_ok=True)
    image = Image.new("RGB", (512, 512), "#9fd3eb")
    draw = ImageDraw.Draw(image)
    draw.rectangle((0, 350, 511, 511), fill="#6f9956")
    draw.rectangle((160, 230, 360, 400), fill="#f3d9ae")
    draw.polygon([(130, 240), (260, 120), (390, 240)], fill="#b34f43")
    draw.rectangle((235, 310, 290, 400), fill="#514238")
    draw.ellipse((55, 55, 125, 125), fill="#ffe2a0")
    image.save(proof / "synthetic-input.png")
    started = time.monotonic()
    results = {}
    def forbidden(*args, **kwargs):
        raise AssertionError("Offline inference attempted a Python outbound socket")
    with patch.object(socket.socket, "connect", forbidden), patch("socket.create_connection", forbidden):
        model = LocalAI(root / ".local-ai/model")
        print("Pinned local model loaded; Python outbound sockets blocked.", flush=True)
        for preset in PROMPTS:
            before = time.monotonic()
            output = model.edit(image, preset)
            if ImageChops.difference(ImageOps.fit(image, output.size), output).getbbox() is None:
                raise RuntimeError("AI returned the unchanged input")
            output.save(proof / (preset + ".png"))
            results[preset] = {"seconds": round(time.monotonic() - before, 2), "size": list(output.size)}
            print(preset, results[preset], flush=True)
    report = {"synthetic_input_only": True, "python_outbound_blocked": True,
              "total_seconds": round(time.monotonic() - started, 2), "results": results}
    (proof / "ai-proof.json").write_text(json.dumps(report, indent=2) + "\n")
    print("Real local AI proof complete. No personal image was used.", flush=True)


if __name__ == "__main__":
    main()
