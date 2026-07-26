"""
Number plate photo -> plate text. Backend OCR, mirrors audio.py's pattern:
heavy model loaded once and reused. EasyOCR (torch-based) — no system binaries.

    pip install easyocr pillow "numpy<2" --break-system-packages

extract_plate(image_path) -> {"plate": str | None, "confidence": float, "candidates": [...]}
warmup() -> load the models once at startup so the first real request is fast.

ROBUST version (demo machine: Apple Silicon Mac, accuracy-first). Changes vs the
laptop "speed" build:
- _MAX_W back up to 1600. Plate text benefits from resolution; an M2 handles the
  extra detection cost fine. Small images are UPSCALED to a floor so tiny plates
  still have enough pixels to recognise.
- Light, non-geometric preprocessing (grayscale, autocontrast, mild sharpen).
  We deliberately DON'T crop/rotate/deskew — the handover notes those made reads
  worse, and the frontend already crops to the framed square.
- Multi-pass: we run detection over a couple of image variants and with relaxed
  detection thresholds, then merge candidates. More chances for a faint/edge
  plate to register; slower but the demo PC can afford it.
- Opportunistic MPS (Apple GPU). We TRY gpu=True and fall back to CPU cleanly if
  EasyOCR's MPS path errors, so this can never break the demo.
"""
from __future__ import annotations

import re
import threading
import numpy as np
from PIL import Image, ImageOps, ImageFilter

_READER = None
_READER_LOCK = threading.Lock()

_MAX_W = 1600          # upper bound on width fed to OCR (was 700 on the laptop)
_MIN_W = 640           # upscale floor: small crops get enlarged to at least this
_ALLOWLIST = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"

# relaxed detection thresholds — let fainter/lower-contrast text register.
# EasyOCR defaults: text_threshold=0.7, low_text=0.4, link_threshold=0.4
_DETECT_KW = dict(text_threshold=0.5, low_text=0.3, link_threshold=0.3, mag_ratio=1.5)


def _build_reader():
    import easyocr
    # Try Apple GPU (MPS) first; fall back to CPU if the backend isn't usable.
    try:
        return easyocr.Reader(["en"], gpu=True, verbose=False)
    except Exception:
        return easyocr.Reader(["en"], gpu=False, verbose=False)


def _get_reader():
    global _READER
    if _READER is None:
        with _READER_LOCK:
            if _READER is None:      # double-checked locking
                _READER = _build_reader()
    return _READER


def warmup() -> None:
    """Load models + run one tiny inference so the first real request is fast.
    Call this at server startup."""
    reader = _get_reader()
    reader.readtext(np.zeros((32, 100, 3), dtype="uint8"))


def _load_scaled(path: str) -> Image.Image:
    """Open, fix EXIF orientation, and scale into the [_MIN_W, _MAX_W] band."""
    img = Image.open(path)
    img = ImageOps.exif_transpose(img)      # respect phone rotation metadata
    img = img.convert("RGB")
    w = img.width
    if w > _MAX_W:
        h = int(img.height * _MAX_W / w)
        img = img.resize((_MAX_W, h), Image.LANCZOS)
    elif w < _MIN_W:
        h = int(img.height * _MIN_W / w)
        img = img.resize((_MIN_W, h), Image.LANCZOS)
    return img


def _variants(img: Image.Image):
    """A few gentle, non-geometric renderings to give the recogniser more shots.
    No cropping/rotation/deskew — those regressed reads per the handover."""
    yield np.array(img)                                    # 1) plain RGB

    gray = ImageOps.grayscale(img)
    contrast = ImageOps.autocontrast(gray, cutoff=2)       # 2) contrast-normalised
    yield np.array(contrast.convert("RGB"))

    sharp = contrast.filter(ImageFilter.UnsharpMask(radius=2, percent=150))
    yield np.array(sharp.convert("RGB"))                   # 3) sharpened


def _clean(text: str) -> str:
    return re.sub(r"[^A-Z0-9]", "", text.upper())


def _plausible_plate(s: str) -> bool:
    # general: 2–8 chars with at least one letter and one digit.
    return 2 <= len(s) <= 8 and any(c.isalpha() for c in s) and any(c.isdigit() for c in s)


def _score(cand: dict) -> tuple:
    """Sort key: plausible first, then confidence, then closeness to typical
    plate length (5–6 chars) as a mild tiebreak."""
    ln = len(cand["text"])
    len_bonus = 0 if 5 <= ln <= 6 else (1 if 4 <= ln <= 7 else 2)
    return (not cand["plausible"], -cand["confidence"], len_bonus)


def extract_plate(image_path: str) -> dict:
    reader = _get_reader()
    img = _load_scaled(image_path)

    # Collect detections across all variants, keeping the best confidence per text.
    by_text: dict[str, dict] = {}
    for arr in _variants(img):
        results = reader.readtext(arr, allowlist=_ALLOWLIST, **_DETECT_KW)
        for _box, text, conf in results:
            cleaned = _clean(text)
            if not cleaned:
                continue
            conf = float(conf)
            prev = by_text.get(cleaned)
            if prev is None or conf > prev["confidence"]:
                by_text[cleaned] = {
                    "text": cleaned,
                    "confidence": conf,
                    "plausible": _plausible_plate(cleaned),
                }

    candidates = list(by_text.values())
    candidates.sort(key=_score)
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
