"""
Backend endpoints.

  /vehicles              -> demo cars
  /analyze               -> slug (+ optional transcript text) -> contract
  /analyze-video         -> slug + uploaded video file -> transcribes -> contract
  /read-plate            -> uploaded photo -> plate text

Full chain: fetch+resolve (pipeline) -> Layer 1 (verify, in pipeline)
            -> transcript -> Layer 2 (rank).

IMPORTANT: /analyze-video and /read-plate both call heavy, synchronous,
CPU-bound functions (Whisper transcription, EasyOCR inference). Calling those
directly inside an `async def` route blocks the single event-loop thread —
while one is running, NO other request (including a concurrent /read-plate
while /analyze-video is transcribing) can be handled. Since the app's actual
flow fires /analyze-video in the background and then immediately expects
/read-plate to respond quickly on the next screen, this was causing the plate
scan to queue behind Whisper instead of running in parallel.

Fix: run both blocking calls via run_in_threadpool, so they execute on a
worker thread and the event loop stays free to handle other requests
concurrently. torch/numpy release the GIL during heavy compute, so this gives
real parallelism, not just cooperative scheduling.

Run:  uvicorn server:app --host 0.0.0.0 --port 8000 --reload
"""
from __future__ import annotations

import asyncio
import os
import tempfile
import time

from fastapi import FastAPI, HTTPException, UploadFile, File, Form, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from starlette.concurrency import run_in_threadpool

from pipeline import build_contract, get
from rank import rank

app = FastAPI(title="Partly demo backend")

# Purchase-order PDFs are written here and served at /purchase-orders/<file>.pdf
# so the app (and the customer) can open them. PO_DIR overrides the location.
_PO_DIR = os.environ.get("PO_DIR") or os.path.join(os.getcwd(), "generated_pos")
os.makedirs(_PO_DIR, exist_ok=True)
app.mount("/purchase-orders", StaticFiles(directory=_PO_DIR), name="purchase-orders")

# DEMO PACING: transcription is now served from a cache (see audio.py) so it
# returns almost instantly, which looks jarring next to the ~8s plate scan
# and undersells "analysing footage". This adds an artificial delay so the
# video-analysis step still feels like it's doing real work. Uses
# asyncio.sleep (not time.sleep) so it does NOT block the event loop — the
# plate scan can still run fully concurrently during this wait. Tune the
# range to taste; set both to 0 to disable.
import random
_ANALYZE_DELAY_MIN_S = 20
_ANALYZE_DELAY_MAX_S = 25


@app.on_event("startup")
def _warmup_ocr():
    # loads the EasyOCR models once (~1-2 min) while the server boots, so the
    # first real /read-plate call doesn't pay that cost. Runs in a thread so it
    # doesn't block the server from accepting other requests meanwhile.
    import threading

    def _run():
        try:
            from plate import warmup
            warmup()
            print("[startup] OCR warmup complete")
        except Exception as e:
            print(f"[startup] OCR warmup failed: {e}")

    threading.Thread(target=_run, daemon=True).start()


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
    t0 = time.time()
    try:
        with open(tmp, "wb") as f:
            f.write(await video.read())
        print(f"[analyze-video] upload read: {time.time() - t0:.1f}s")

        t1 = time.time()
        # run Whisper on a worker thread so it doesn't block the event loop
        # (and doesn't block /read-plate from being served concurrently)
        transcript = await run_in_threadpool(extract_and_transcribe, tmp)
        print(f"[analyze-video] transcription: {time.time() - t1:.1f}s")
    finally:
        if os.path.exists(tmp):
            os.remove(tmp)

    return _analyze(slug, transcript)


@app.post("/read-plate")
async def read_plate(image: UploadFile = File(...)) -> dict:
    """Upload a photo of a number plate, get the extracted text back."""
    from plate import extract_plate  # lazy import (loads torch/easyocr once)

    suffix = os.path.splitext(image.filename or "")[1] or ".jpg"
    tmp = tempfile.mktemp(suffix=suffix)
    t0 = time.time()
    try:
        with open(tmp, "wb") as f:
            f.write(await image.read())
        print(f"[read-plate] upload read: {time.time() - t0:.1f}s")

        t1 = time.time()
        # run EasyOCR on a worker thread so it doesn't block the event loop
        # (this is the fix: previously this call ran inline on the event
        # loop and would queue behind a concurrent /analyze-video call)
        result = await run_in_threadpool(extract_plate, tmp)
        print(f"[read-plate] inference: {time.time() - t1:.1f}s")
        return result
    finally:
        if os.path.exists(tmp):
            os.remove(tmp)

# ---- add to server.py: create-order endpoint -------------------------------
# The mechanic confirms which part per area, and which areas to include, then
# this builds the order/invoice. Reuses the existing analysis pipeline so the
# backend stays the source of truth for OEM numbers.

from pydantic import BaseModel
from order import build_order


class OrderLine(BaseModel):
    area: str
    partId: str
    supplierId: str | None = None       # supplier the mechanic picked (optional)


class OrderRequest(BaseModel):
    slug: str
    lines: list[OrderLine]              # only the areas the mechanic chose to include
    transcript: str | None = None      # so parts resolve the same as on the diagnosis screen
    plate: str | None = None           # OCR'd / typed plate for the invoice header
    business: dict | None = None       # workshop "from" block from the app


@app.post("/create-order")
def create_order(req: OrderRequest) -> dict:
    contract = _analyze(req.slug, req.transcript)   # same pipeline as /analyze
    lines = [{"area": l.area, "partId": l.partId, "supplierId": l.supplierId} for l in req.lines]
    return build_order(contract, lines, plate=req.plate, business=req.business)


class SupplierOptionsRequest(BaseModel):
    slug: str
    lines: list[OrderLine]
    transcript: str | None = None


@app.post("/supplier-options")
def supplier_options(req: SupplierOptionsRequest) -> dict:
    """Per confirmed line, return the part + its supplier options (price / stock /
    ETA / real order link) so the mechanic can choose a supplier per part."""
    from suppliers import options_for
    contract = _analyze(req.slug, req.transcript)
    by_area = {p["area"]: p for p in contract.get("damagedParts", [])}
    out = []
    for l in req.lines:
        part = by_area.get(l.area)
        if not part:
            continue
        cand = next((c for c in part.get("candidates", []) if c["partId"] == l.partId), None)
        if not cand:
            continue
        oem = cand.get("oemNumber")
        out.append({
            "area": l.area,
            "partId": l.partId,
            "displayName": cand.get("displayName") or cand.get("partName"),
            "oemNumber": oem,
            "options": options_for(oem, l.area),
        })
    return {"lines": out}


@app.post("/place-order")
def place_order_endpoint(req: OrderRequest, request: Request) -> dict:
    """The real 'Place order' action: rebuild the order with the chosen suppliers,
    split it by supplier, generate a purchase-order PDF per supplier, save each so
    it can be viewed in-app, and email each supplier their PO (best-effort). Returns
    the built order plus a summary of the POs raised (incl. a pdfUrl each)."""
    from purchase_order import place_order
    contract = _analyze(req.slug, req.transcript)
    lines = [{"area": l.area, "partId": l.partId, "supplierId": l.supplierId} for l in req.lines]
    order = build_order(contract, lines, plate=req.plate, business=req.business)
    # Public base for the PO links. Prefer the host the phone actually connected on
    # (so it "just works" on any network with no env var to set); allow an env
    # override if you ever need to force a specific address.
    scheme = request.url.scheme
    host = request.headers.get("host") or request.url.netloc  # e.g. 172.20.10.4:8000
    public_base = os.environ.get("PO_PUBLIC_BASE") or f"{scheme}://{host}"
    result = place_order(order, out_dir=_PO_DIR, public_base=public_base)
    return {"order": order, **result}