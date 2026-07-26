"""
Number plate photo -> plate text. Backend OCR, mirrors audio.py's pattern:
heavy model loaded once and reused. EasyOCR (torch-based) — no system binaries,
pip-installable, reuses the torch stack Whisper already pulls in.

    pip install easyocr "numpy<2" --break-system-packages

extract_plate(image_path) -> {"plate": str | None, "confidence": float, "candidates": [...]}
warmup() -> load the model once at startup so the first real request is fast.

RESTORED to the original full-strength version: the raw image goes straight to
readtext at full resolution, no downscale / allowlist / preprocessing / multi-pass.
Those were all speed hacks for a weaker laptop and each one could cost accuracy;
the demo M2 is fast enough to just run it straight. The ONLY additions kept over
the original are a thread lock and warmup() — neither changes what the model sees
or how it reads, so neither affects accuracy.
"""
from __future__ import annotations

import re
import threading

_READER = None  # lazy-loaded once, reused across requests
_READER_LOCK = threading.Lock()


def _get_reader():
    global _READER
    if _READER is None:
        with _READER_LOCK:
            if _READER is None:      # double-checked locking
                import easyocr
                _READER = easyocr.Reader(["en"], gpu=False, verbose=False)
    return _READER


def warmup() -> None:
    """Load the model + run one tiny inference so the first real request is fast.
    Call this at server startup. Does not affect accuracy."""
    import numpy as np
    reader = _get_reader()
    reader.readtext(np.zeros((32, 100, 3), dtype="uint8"))


def _clean(text: str) -> str:
    # plates are alphanumeric; strip spaces, dashes, punctuation
    return re.sub(r"[^A-Z0-9]", "", text.upper())


def _plausible_plate(s: str) -> bool:
    # NZ plates are ~2-6 alphanumerics. Loose filter to drop obvious noise.
    return 2 <= len(s) <= 8 and any(c.isalpha() for c in s) and any(c.isdigit() for c in s)


def extract_plate(image_path: str) -> dict:
    """Read the most plate-like text from an image.

    Returns the best candidate plus all candidates so the caller / UI can
    let the user correct it if OCR picks the wrong text.
    """
    reader = _get_reader()
    results = reader.readtext(image_path)  # [(box, text, conf), ...]

    candidates = []
    for _box, text, conf in results:
        cleaned = _clean(text)
        if cleaned:
            candidates.append({
                "text": cleaned,
                "confidence": float(conf),
                "plausible": _plausible_plate(cleaned),
            })

    # prefer plausible plates, then highest confidence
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
