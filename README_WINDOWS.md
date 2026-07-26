# Mechanically — Partly Hackathon 2026 (Windows)

React Native (Expo) + Firebase app with a FastAPI backend. Capture a damage
video + narration -> transcribe it (Whisper) -> identify damaged parts from
Partly's data -> confirm parts -> choose a supplier per part -> raise a real
purchase order (PDF + optional email) per supplier. Number plate is read by OCR.

> **Mac users:** use `README_MAC.md` instead — the commands differ.
> All commands below are **PowerShell**.

Honest framing for the demo: transcription and plate OCR are real; the damage
*scoring* is Partly's, served from the dataset. Pricing/stock/ETA are illustrative
estimates. The supplier deep-links and the purchase-order PDFs/emails are real.

---

## Stack

- **Expo** + **Expo Router** (file-based routes, TypeScript)
- **Firebase**: Auth (email/password), Firestore (cars, workshop profiles, saved orders)
- **Our backend** (`backend/`, port **8000**): FastAPI — transcription, OCR,
  contract building, supplier options, order + purchase-order generation/email
- **Dataset API** (`api/`, port **8420**): provided, GET-only, 8 pre-scored vehicles

### The flow
```
dashboard -> capture video -> read plate -> dashboard (car appears)
   -> open car -> diagnosis (confirm parts) -> choose suppliers -> invoice
   -> place order -> per-supplier purchase orders (view PDF / emailed)
```

---

## Project structure

```
app/                    Screens (Expo Router — each file is a route)
  _layout.tsx            Root navigation stack
  index.tsx              Dashboard (protected; redirects to /login if signed out)
  login.tsx / signup.tsx Auth
  onboarding*.tsx        Workshop details; seeds a demo car
  file-upload.tsx        Record/upload walkaround video; starts background analysis
  customer-detail.tsx    Number plate capture (photo -> crop -> OCR, or typed)
  diagnosis-flow.tsx     Confirm parts; blueprint thumbnails + full-size modal
  supplier-select.tsx    Choose a supplier per part (price / stock / ETA + real link)
  invoice.tsx            Order summary; place order -> per-supplier purchase orders

src/
  config/api.ts          HOST/BACKEND/DATASET_API — the ONE place to edit the IP
  config/firebase.ts     Firebase SDK init
  context/JobContext.tsx In-progress job state (video analysis, plate) — survives nav
  services/              auth / firestore / workshop services
  hooks/useAuth.ts       Current-user hook

backend/                 FastAPI backend (our code)
  server.py              Endpoints (see table below)
  pipeline.py            Prediction -> resolve candidates -> contract (+ diagram image URLs)
  verify.py / rank.py / zones.py   Layer-1 flags, transcript ranking, zones
  audio.py               Video -> transcript (Whisper; demo caching — see below)
  plate.py               Photo -> plate text (EasyOCR)
  suppliers.py           Supplier options + real-OEM mapping + deep-links
  order.py               Builds the order from confirmed lines + chosen suppliers
  purchase_order.py      Splits by supplier, generates PO PDFs, emails (Resend)

api/                     Dataset API (provided, not ours)
firestore.rules          Firestore security rules
```

---

## Prerequisites (install once)

- **Python 3.12+**, **Node.js 18+** + **npm**
- **Expo Go** on your phone
- A **Firebase** project (Auth + Firestore)
- Phone and laptop on the **same Wi-Fi network**

---

## One-time setup

Open **PowerShell** in the project root.

### 1. App dependencies

```powershell
npm install
npx expo install expo-camera expo-image-picker expo-asset
```

### 2. Backend Python dependencies

```powershell
# from backend/
pip install fastapi "uvicorn[standard]" "pydantic>=2" `
            openai-whisper imageio-ffmpeg soundfile "numpy<2" `
            easyocr pillow torch torchvision `
            reportlab requests
```

Notes:
- `numpy` **must be < 2** or torch / easyocr / whisper crash.
- `reportlab` builds the purchase-order PDFs; `requests` powers Resend email.

Verify:
```powershell
python -c "import numpy; print(numpy.__version__)"   # expect 1.26.x
python -c "import whisper, easyocr, reportlab; print('ok')"
```

### 3. Firebase

At https://console.firebase.google.com:
- Enable **Authentication -> Email/Password**
- Create a **Firestore** database
- Put your config in `src/config/firebase.ts` (must export `db`)

### 4. Set your laptop's IP (the #1 recurring gotcha)

`src/config/api.ts` is the single source of truth. Set `HOST` to your laptop's
Wi-Fi IPv4:

```ts
export const HOST = "172.20.10.4"; // <-- change per machine / network
export const BACKEND = `http://${HOST}:8000`;
export const DATASET_API = `http://${HOST}:8420`;
```

Find your IPv4:
```powershell
ipconfig
```
Grab **Wireless LAN adapter Wi-Fi -> IPv4 Address**. **Not** the WSL `vEthernet`
adapter, and **not** `127.0.0.1`. It can change between networks, so re-check
before demoing.

**Firewall:** the first time uvicorn binds on a new network, Windows may prompt to
allow it — click **Allow**. If the phone can't reach the backend later, allow
inbound TCP on ports **8000** and **8420** for Python in Windows Defender Firewall.

---

## Running it

Three **PowerShell** windows. Set env vars in the **same window** as their server.

```powershell
# -- Terminal 1 — dataset API (from api/) --
cd api
$env:DATA_DIR="../data"
uvicorn main:app --host 0.0.0.0 --port 8420        # (or app.main:app if your entry is app/main.py)


# -- Terminal 2 — our backend (from backend/) --
cd backend
$env:DATASET_URL="http://localhost:8420"                 # backend -> dataset (local, fast)
$env:PUBLIC_DATASET_URL="http://172.20.10.4:8420"        # phone -> diagram images (YOUR ip)
# optional — real PO emails (see "Email"):
# $env:RESEND_API_KEY="re_xxx"
# $env:PO_FROM_EMAIL="onboarding@resend.dev"
# $env:PO_DEMO_INBOX="mechanicallydemo@gmail.com"
uvicorn server:app --host 0.0.0.0 --port 8000 --reload
# wait for: [startup] OCR warmup complete


# -- Terminal 3 — the app (from project root) --
npx expo start --lan --clear        # --lan when phone + laptop share a network; --tunnel if isolated
```

Replace `172.20.10.4` with the IP in `api.ts`.

> **`--lan` vs `--tunnel`:** `--lan` is faster and more reliable when phone +
> laptop share a network/hotspot. Fall back to `--tunnel` only if the phone can't
> see the laptop directly (isolated venue wifi).
>
> **Purchase-order links** derive their own address from the request — no env
> var needed. **Diagram images** need `PUBLIC_DATASET_URL` set to your IP (the
> URL is baked in when the contract is built, before a request exists).

---

## Environment variables (reference)

| Var | Where | What it does | Needed? |
|---|---|---|---|
| `DATA_DIR` | dataset API | points at `../data` | yes |
| `DATASET_URL` | backend | backend -> dataset API (keep `localhost`) | recommended |
| `PUBLIC_DATASET_URL` | backend | phone-reachable base for **diagram images** — set to your IP | yes, for blueprints |
| `PO_PUBLIC_BASE` | backend | override PO link base (auto-derived from request if unset) | no |
| `PO_DIR` | backend | where PO PDFs are written (default `.\generated_pos`) | no |
| `RESEND_API_KEY` | backend | enables real PO emails | email only |
| `PO_FROM_EMAIL` | backend | sender; `onboarding@resend.dev` until a domain is verified | email only |
| `PO_DEMO_INBOX` | backend | where demo POs are sent | email only |

Set an env var for this PowerShell window: `$env:VAR="value"`. It only applies to
that window, so put each in the same window as the server that reads it.

---

## Backend endpoints

Full docs at `http://<HOST>:8000/docs`.

| endpoint | what it does |
|---|---|
| `GET /vehicles` | list of demo cars |
| `POST /analyze` | slug (+ optional transcript) -> damage contract (fast, no video) |
| `POST /analyze-video` | slug + uploaded video -> transcribes -> contract |
| `POST /read-plate` | uploaded photo -> plate text |
| `POST /supplier-options` | confirmed lines -> supplier options per part (price/stock/ETA/link) |
| `POST /create-order` | confirmed lines + chosen suppliers -> invoice/order |
| `POST /place-order` | raises a purchase order per supplier (PDF + optional email) |
| `GET /purchase-orders/<file>.pdf` | serves generated PO PDFs |

---

## Email (Resend) — optional but real

**Place order** always generates a PDF per supplier and shows it in-app. To also
*send* the POs, set three vars in the backend PowerShell window, then start uvicorn:

```powershell
$env:RESEND_API_KEY="re_your_key_here"
$env:PO_FROM_EMAIL="onboarding@resend.dev"
$env:PO_DEMO_INBOX="mechanicallydemo@gmail.com"
uvicorn server:app --host 0.0.0.0 --port 8000 --reload
```

**Important:** on `onboarding@resend.dev`, Resend only delivers to your own account
email — so `PO_DEMO_INBOX` must be the address your Resend account is registered
under. To send anywhere (real supplier desks), verify a domain in the dashboard and
set `PO_FROM_EMAIL` to an address on it. Free tier: 100 emails/day. Without these
vars, POs are still generated and viewable; email is just skipped.

> Don't commit the key. Keep it in the PowerShell window (or a gitignored `.env`),
> and rotate it after the event.

---

## Demo-day behavior (read before "fixing" this)

Two things in `backend/` are intentionally tuned for a live demo:

- **`audio.py` always returns a cached transcript** (`_USE_CACHE = True`),
  regardless of which video is uploaded. Real Whisper transcription does run in
  normal use, but for demo reliability (no slow/varying transcription live, no CPU
  contention with the plate scan) it short-circuits to a known-good real
  transcript. To force real transcription: set `_USE_CACHE = False` at the top of
  `audio.py`, or call `_transcribe_for_real(path)`.
- **`server.py`'s `/analyze-video` adds an artificial ~20-25s delay**
  (`_ANALYZE_DELAY_MIN_S` / `_ANALYZE_DELAY_MAX_S`) so "analysing footage" doesn't
  look suspiciously instant next to the ~8s plate scan. Uses `asyncio.sleep`, so
  it doesn't block the event loop. Set both to `0` to disable.

`/analyze-video` and `/read-plate` both run their heavy work (Whisper / EasyOCR)
via `run_in_threadpool`, so they run concurrently — the app kicks off video
analysis in the background while the mechanic scans the plate on the next screen.

---

## Demo happy path

1. Log in -> onboarding seeds a demo car.
2. Capture damage video -> read plate (crop tight to the plate) -> car appears
   (pending -> ready).
3. Open the car -> **Diagnosis**: confident parts pre-selected; ambiguous ones
   flagged "Requires review". Tap a part's thumbnail to view the blueprint.
4. **Choose suppliers**: pick a supplier per part (price vs stock vs ETA). "View
   live listing" opens the real supplier page.
5. **Invoice -> Place order**: raises one PO per supplier. Tap a PO to view its
   PDF; emailed too if Resend is configured. The car flips to *ordered* and the
   POs are saved — reopen the car to see them again.

Demo car: **hyundai-iload-ezu765** (plate EZU765). Ambiguity moment: Rear Emblem
resolves to "Tailgate Badge - Left" from the transcript "left".

---

## Quick backend tests (curl)

Use `curl.exe` (the real curl), not the PowerShell `curl` alias.

```powershell
curl.exe -X POST "http://localhost:8000/analyze" -H "Content-Type: application/json" -d "{\"slug\":\"hyundai-iload-ezu765\",\"transcript\":\"left\"}"

curl.exe -X POST "http://localhost:8000/read-plate" -F "image=@C:\path\to\plate.jpg"

curl.exe -X POST "http://localhost:8000/place-order" -H "Content-Type: application/json" -d "{\"slug\":\"hyundai-iload-ezu765\",\"transcript\":\"left\",\"plate\":\"EZU765\",\"lines\":[{\"area\":\"Rear Emblem\",\"partId\":\"2140b5bf-70f0-4ed7-a5b4-17b61c41cc14\",\"supplierId\":\"partly\"}]}"
```

---

## Before the demo — verify these

- **Supplier deep-links / OEM numbers.** The demo car's real Hyundai OEM numbers
  in `backend/suppliers.py` (`REAL_OEM`) are **unverified placeholders**. Confirm
  each against a real iLoad/H1 tailgate diagram (partsouq / hyundaipartsdeal), and
  confirm the search-URL format in `_SEARCH_TEMPLATES` resolves. Until then,
  deep-links may land on an empty search.
- **IP** in `src/config/api.ts` matches this laptop (and `PUBLIC_DATASET_URL`).
- `/docs` opens from the **phone** browser (proves the phone can reach the backend).
- **Record a clean end-to-end run** as a backup video in case the wifi/Expo flakes.

---

## Troubleshooting

| Symptom | Likely cause / fix |
|---|---|
| **"scan failed — type it in"**, fails instantly | Phone can't reach the backend. Check `HOST` in `api.ts`, same Wi-Fi, **Windows Firewall** (allow ports 8000/8420). Test `http://<HOST>:8000/docs` from the phone. |
| **First plate scan fails, later ones work** | Scanned before OCR warmup finished. Wait for `[startup] OCR warmup complete`. |
| **Plate OCR slow / inaccurate** | Crop tight to the plate on capture. OCR reads best on a clean, close crop. |
| **Blueprint images don't load** | `PUBLIC_DATASET_URL` not set to your IP (defaults to `localhost`, unreachable from phone). Re-run a diagnosis after setting it. |
| **Place order -> "couldn't place the order" / JSON parse error** | Backend 500. Most common: `reportlab` not installed. Check the uvicorn traceback. |
| **POs generated but not emailed** | `RESEND_API_KEY` unset, or `PO_DEMO_INBOX` isn't your Resend account email while on `onboarding@resend.dev`. |
| **`ModuleNotFoundError: reportlab` / `requests`** | `pip install reportlab requests`, restart uvicorn. |
| **numpy / torch / easyocr import crash** | numpy upgraded past 2. `pip install "numpy<2"`. |
| **App edits not taking effect** | `npx expo start --lan --clear`, fully quit Expo Go. |
| **Backend edits not taking effect** | Run uvicorn with `--reload`, or restart it. |
| **Duplicate route error ("invoice (2)")** | A file downloaded with a suffix; rename to the exact route name. |
| **`curl` behaves oddly** | PowerShell's `curl` is an alias for `Invoke-WebRequest`. Use `curl.exe`. |

---

## Firestore notes

- Cars show only where `createdBy == uid` — any created/seeded car must set `createdBy`.
- Requires Firestore initialised in `src/config/firebase.ts` (export `db`).
- Car lifecycle: `pending` (processing) -> `ready` (diagnosed) -> `ordered` (order placed).
- Placed orders persist the `order` **and** the raised `purchaseOrders` onto the car,
  so reopening an ordered job shows the POs again.
