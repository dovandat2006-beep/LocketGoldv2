"""Pinned, offline-only SD-Turbo image-to-image inference on the owner's Mac."""
import hashlib
import json
import os
from pathlib import Path

from PIL import ImageOps, ImageStat

MANIFEST = Path(__file__).with_name("model-manifest.json")
PROMPTS = {
    "local_ai_watercolor": "Watercolor painting of the same scene, soft pigments on textured paper, preserve the original composition",
    "local_ai_ink": "Detailed black ink illustration of the same scene on white paper, fine linework, preserve the original composition",
}


def verify_model(directory):
    directory = Path(directory).resolve(strict=True)
    manifest = json.loads(MANIFEST.read_text())
    expected = set()
    for entry in manifest["files"]:
        relative = entry["path"]
        target = directory / relative
        if target.is_symlink() or directory not in target.resolve().parents:
            raise ValueError("Unsafe model file")
        if not target.is_file() or target.stat().st_size != entry["size"]:
            raise ValueError("Model file missing or wrong size")
        digest = hashlib.sha256()
        with target.open("rb") as source:
            for chunk in iter(lambda: source.read(4 * 1024 * 1024), b""):
                digest.update(chunk)
        if digest.hexdigest() != entry["sha256"]:
            raise ValueError("Model integrity mismatch")
        expected.add(relative)
    actual = {str(p.relative_to(directory)) for p in directory.rglob("*") if p.is_file()}
    if actual != expected:
        raise ValueError("Unexpected model files")


class LocalAI:
    def __init__(self, directory):
        # Set before importing HF libraries. No inference API, cache download or telemetry.
        os.environ["HF_HUB_OFFLINE"] = "1"
        os.environ["TRANSFORMERS_OFFLINE"] = "1"
        os.environ["HF_HUB_DISABLE_TELEMETRY"] = "1"
        os.environ["DO_NOT_TRACK"] = "1"
        os.environ["TOKENIZERS_PARALLELISM"] = "false"
        verify_model(directory)
        import torch
        from diffusers import StableDiffusionImg2ImgPipeline

        if not torch.backends.mps.is_available():
            raise RuntimeError("Apple MPS is required by this 8-GB Mac configuration")
        self.torch = torch
        self.pipeline = StableDiffusionImg2ImgPipeline.from_pretrained(
            str(Path(directory).resolve()), local_files_only=True, use_safetensors=True,
            variant="fp16", torch_dtype=torch.float16, low_cpu_mem_usage=True,
        ).to("mps")
        self.pipeline.set_progress_bar_config(disable=True)
        self.pipeline.vae.enable_slicing()

    def edit(self, image, preset):
        if preset not in PROMPTS:
            raise ValueError("Unknown local AI preset")
        # Low-memory profile for this 8-GB Mac: 256px, one effective denoising step.
        image = ImageOps.fit(image, (256, 256))
        with self.torch.inference_mode():
            result = self.pipeline(
                prompt=PROMPTS[preset], image=image, strength=0.5,
                num_inference_steps=2, guidance_scale=0.0,
            ).images[0].convert("RGB")
        self.torch.mps.empty_cache()
        # A black/constant image may indicate a failed half-precision inference.
        if max(ImageStat.Stat(result).stddev) < 1:
            raise RuntimeError("Local model produced an invalid constant image")
        return result
