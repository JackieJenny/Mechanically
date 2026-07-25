"""
Transcribe a video with Whisper without any system ffmpeg. We extract audio
with imageio-ffmpeg's bundled binary, load the wav ourselves, and hand Whisper
a raw float array so it never calls ffmpeg itself.

Setup:  pip install imageio-ffmpeg soundfile numpy
Run:    python transcribe.py data/damage-contexts/<vehicle>/video.mp4
"""
import os
import sys
import subprocess
import numpy as np
import soundfile as sf
import imageio_ffmpeg
import whisper

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()

video = sys.argv[1] if len(sys.argv) > 1 else "data/damage-contexts/hyundai-iload-ezu765/video.mp4"
wav = "temp_audio.wav"

print("extracting audio...")
subprocess.run(
    [FFMPEG, "-y", "-i", video, "-ac", "1", "-ar", "16000", "-vn", wav],
    check=True, capture_output=True,
)

print("loading wav...")
audio, sr = sf.read(wav, dtype="float32")   # mono 16kHz float array
if audio.ndim > 1:
    audio = audio.mean(axis=1)

print("loading model...")
model = whisper.load_model("base")   # tiny = faster
print("transcribing...")
result = model.transcribe(audio)     # pass the array, not the path

os.remove(wav)

print("\n--- TRANSCRIPT ---")
print(result["text"].strip())
