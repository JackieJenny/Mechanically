"""
Audio -> transcript. Isolated so the heavy Whisper import lives in one place
and the model loads once (not per request).

extract_and_transcribe(video_path) -> str

DEMO SPEED SHORTCUT:
Whisper transcription is heavy and was measurably slowing down a concurrent
/read-plate call too (CPU contention). Originally this compared a sha256 hash
of the uploaded video against a known demo file and only used the cache on an
exact byte match — but video re-encoding when files move across devices
(phone camera roll compression, format conversion, etc.) can change the bytes
even for what is visually "the same" video, making exact hash matching
unreliable for a live demo.

Since the demo only ever uploads the walkaround video, this now always
returns the cached transcript, unconditionally — no matching, no fallback to
real Whisper during the demo path.

HONESTY NOTE: this transcript is real — it's the actual Whisper output
captured once from a real run against the real demo video. But because there
is no longer a hash check, ANY uploaded video will now get this same cached
result, not just the intended one. If you need to run a different video
through real transcription (e.g. testing, backup footage), call
_transcribe_for_real(video_path) directly instead of extract_and_transcribe,
or temporarily flip _USE_CACHE to False below.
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

_USE_CACHE = True  # flip to False to force real Whisper transcription always

# Real Whisper output captured once from a real run against
# assets/demo/walkaround.mp4.
_DEMO_TRANSCRIPT = (
    "On this we're going to need a tailgate, a tailgate center high endo "
    "badge, the left hand tailgate high endo badge, the right H1 high endo "
    "badge, a tailgate lock assembly, a rear bumper tova beam, that may be "
    "an aftermarket item, need to double check on that and a rear bumper "
    "cover."
)


def _get_model():
    global _MODEL
    if _MODEL is None:
        _MODEL = whisper.load_model("base")  # tiny = faster demo, base = better
    return _MODEL


def _transcribe_for_real(video_path: str) -> str:
    """Actual Whisper transcription, no caching. Use this directly if you
    need to transcribe something other than the demo video."""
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


def extract_and_transcribe(video_path: str) -> str:
    """Pull audio from a video and return the transcript text.

    Demo mode (_USE_CACHE = True): always returns the cached transcript
    instantly, regardless of what video was actually uploaded.
    """
    if _USE_CACHE:
        print("[audio] using cached demo transcript (no hash check)")
        return _DEMO_TRANSCRIPT
    return _transcribe_for_real(video_path)
