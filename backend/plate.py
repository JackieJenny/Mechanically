"""
Number plate photo -> plate text. Backend OCR, mirrors audio.py's pattern:
heavy model loaded once and reused. EasyOCR (torch-based) — no system binaries.

    pip install easyocr pillow --break-system-packages

extract_plate(image_path) -> {"plate": str | None, "confidence": float, "candidates": [...]}
warmup() -> load the models once at startup so the first real request is fast.

SPEED TEST CHANGES (vs previous version):
- _MAX_W dropped from 1000 -> 700. Plate text is large/high-contrast, so this
  should have minimal accuracy impact while cutting detection cost (detection
  scales with pixel count). If plates stop reading reliably, bump this back up
  a bit (try 800) rather than reverting all the way to 1000.
- readtext() now passes allowlist=<alphanumerics>, which constrains the
  recognition stage to plate-relevant characters instead of full text
  decoding, which can speed up recognition.
"""
from __future__ import annotations

import re
import threading
from PIL import Image

_READER = None
_READER_LOCK = threading.Lock()
_MAX_W = 700    # was 1000 — testing lower value for speed; bump back up if accuracy suffers
_ALLOWLIST = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"


def _get_reader():
    global _READER
    if _READER is None:
        with _READER_LOCK:
            if _READER is None:      # double-checked locking
                import easyocr
                _READER = easyocr.Reader(["en"], gpu=False, verbose=False)
    return _READER


def warmup() -> None:
    """Load models + run one tiny inference so the first real request is fast.
    Call this at server startup."""
    reader = _get_reader()
    # a tiny blank image just to force the full inference path to initialise
    import numpy as np
    reader.readtext(np.zeros((32, 100, 3), dtype="uint8"))


def _downscale(path: str) -> str:
    """Shrink large images so OCR doesn't chew through millions of pixels."""
    img = Image.open(path)
    if img.width > _MAX_W:
        h = int(img.height * _MAX_W / img.width)
        img = img.convert("RGB").resize((_MAX_W, h))
        out = path + ".small.jpg"
        img.save(out, quality=85)
        return out
    return path


def _clean(text: str) -> str:
    return re.sub(r"[^A-Z0-9]", "", text.upper())


def _plausible_plate(s: str) -> bool:
    return 2 <= len(s) <= 8 and any(c.isalpha() for c in s) and any(c.isdigit() for c in s)


def extract_plate(image_path: str) -> dict:
    reader = _get_reader()
    small = _downscale(image_path)
    results = reader.readtext(small, allowlist=_ALLOWLIST)

    candidates = []
    for _box, text, conf in results:
        cleaned = _clean(text)
        if cleaned:
            candidates.append({
                "text": cleaned,
                "confidence": float(conf),
                "plausible": _plausible_plate(cleaned),
            })

    candidates.sort(key=lambda c: (not c["plausible"], -c["confidence"]))
    best = candidates[0] if candidates else None
    return {
        "plate": best["text"] if best else None,
        "confidence": best["confidence"] if best else 0.0,
        "candidates": candidates,
    }


if __name__ == "__main__":
    import sys, time
    path = sys.argv[1] if len(sys.argv) > 1 else "plate.png"
    t0 = time.time(); warmup(); print(f"warmup: {time.time()-t0:.1f}s")
    t0 = time.time(); r = extract_plate(path); print(f"infer:  {time.time()-t0:.1f}s")
    print(r)