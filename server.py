"""
A's upload wrapper. The endpoint the frontend calls.

MVP: frontend sends the slug (which of the 8 demo vehicles this is). The video
can be uploaded alongside for realism / transcription, but the slug is what
drives the prediction. In a real product the video would be scored server-side;
here we run on the pre-scored dataset.

Run:  uvicorn server:app --port 8000 --reload
Then: POST http://localhost:8000/analyze   body: {"slug": "hyundai-iload-ezu765"}
      GET  http://localhost:8000/vehicles   (list the demo cars)
"""
from __future__ import annotations

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from pipeline import build_contract, get

app = FastAPI(title="Partly demo backend")

# let the Expo app call this from a phone / browser
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class AnalyzeRequest(BaseModel):
    slug: str


@app.get("/vehicles")
def vehicles() -> list[dict]:
    """The demo cars the frontend can pick from."""
    return [v for v in get("/vehicles") if v.get("has_prediction")]


@app.post("/analyze")
def analyze(req: AnalyzeRequest) -> dict:
    """Slug in -> full verified contract out (fetch + resolve + verify)."""
    try:
        return build_contract(req.slug)
    except SystemExit:
        raise HTTPException(status_code=404, detail=f"unknown vehicle: {req.slug}")
