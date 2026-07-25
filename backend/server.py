"""
Backend endpoints.

  /vehicles              -> demo cars
  /analyze               -> slug (+ optional transcript text) -> contract
  /analyze-video         -> slug + uploaded video file -> transcribes -> contract

Full chain: fetch+resolve (pipeline) -> Layer 1 (verify, in pipeline)
            -> transcript -> Layer 2 (rank).

Run:  uvicorn server:app --port 8000 --reload
"""
from __future__ import annotations

import os
import tempfile

from fastapi import FastAPI, HTTPException, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from pipeline import build_contract, get
from rank import rank

app = FastAPI(title="Partly demo backend")
app.add_middleware(
    CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"],
)


def _analyze(slug: str, transcript: str | None) -> dict:
    try:
        contract = build_contract(slug)          # fetch + resolve + Layer 1
    except SystemExit:
        raise HTTPException(status_code=404, detail=f"unknown vehicle: {slug}")
    if transcript:
        contract["transcript"] = transcript
        contract = rank(contract)                # Layer 2
    return contract


class AnalyzeRequest(BaseModel):
    slug: str
    transcript: str | None = None


@app.get("/vehicles")
def vehicles() -> list[dict]:
    return [v for v in get("/vehicles") if v.get("has_prediction")]


@app.post("/analyze")
def analyze(req: AnalyzeRequest) -> dict:
    """Text path: slug (+ optional pre-made transcript)."""
    return _analyze(req.slug, req.transcript)


@app.post("/analyze-video")
async def analyze_video(slug: str = Form(...), video: UploadFile = File(...)) -> dict:
    """Video path: upload a video, transcribe it server-side, then analyze."""
    # transcription is heavy; import lazily so /analyze stays fast to start
    from audio import extract_and_transcribe

    suffix = os.path.splitext(video.filename or "")[1] or ".mp4"
    tmp = tempfile.mktemp(suffix=suffix)
    try:
        with open(tmp, "wb") as f:
            f.write(await video.read())
        transcript = extract_and_transcribe(tmp)
    finally:
        if os.path.exists(tmp):
            os.remove(tmp)

    return _analyze(slug, transcript)
