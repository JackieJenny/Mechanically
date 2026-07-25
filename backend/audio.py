"""
Audio -> transcript. Isolated so the heavy Whisper import lives in one place
and the model loads once (not per request).

extract_and_transcribe(video_path) -> str
"""
from __future__ import annotations
import os
import subprocess
import tempfile

import numpy as np
import soundfile as sf
import imageio_ffmpeg
import whisper

_FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
_MODEL = None  # lazy-loaded once, reused across requests


def _get_model():
    global _MODEL
    if _MODEL is None:
        _MODEL = whisper.load_model("base")  # tiny = faster demo, base = better
    return _MODEL


def extract_and_transcribe(video_path: str) -> str:
    """Pull audio from a video and return the transcript text."""
    wav = tempfile.mktemp(suffix=".wav")
    try:
        subprocess.run(
            [_FFMPEG, "-y", "-i", video_path, "-ac", "1", "-ar", "16000", "-vn", wav],
            check=True, capture_output=True,
        )
        audio, _ = sf.read(wav, dtype="float32")
        if audio.ndim > 1:
            audio = audio.mean(axis=1)
        result = _get_model().transcribe(audio)
        return result["text"].strip()
    finally:
        if os.path.exists(wav):
            os.remove(wav)
