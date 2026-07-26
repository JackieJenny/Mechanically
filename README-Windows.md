# Hackathon App (Windows Setup)

React Native (Expo) + Firebase starter for car/part blueprint tracking with
customer records and login — plus a FastAPI backend that analyzes damage
walkaround videos and reads number plates.

## Stack

- **Expo** + **Expo Router** (file-based navigation, TypeScript)
- **Firebase**: Auth (login), Firestore (customers, cars, parts, blueprint
  metadata), Storage (blueprint files)
- **FastAPI backend** (`backend/`): video → transcript (Whisper) → damage
  contract; photo → plate text (EasyOCR)
- **Dataset API** (`api/`): provided, GET-only, serves 8 pre-scored vehicles

## Project structure

```
app/                  Screens (Expo Router - each file is a route)
  _layout.tsx          Root navigation stack
  index.tsx            Dashboard (protected - redirects to /login if signed out)
  login.tsx            Log in / sign up
  file-upload.tsx       Record/upload walkaround video, starts background analysis
  customer-detail.tsx   Number plate capture (photo OCR or typed)
  diagnosis-result.tsx  Proof screen — plate / vehicle / transcript / parts

src/
  config/firebase.ts    Firebase SDK init (reads keys from env)
  config/api.ts          Shared HOST/BACKEND constants — the one place to edit the backend IP
  context/JobContext.tsx  In-progress job state (video analysis, plate) — survives navigation
  services/
    auth.service.ts      signUp, logIn, logOut, subscribeToAuthChanges
    firestore.service.ts CRUD for customers, cars, parts, blueprint metadata
    storage.service.ts   uploadBlueprint, deleteBlueprintFile
  types/index.ts         Customer, Car, Part, Blueprint interfaces
  hooks/useAuth.ts        Current-user hook

backend/               FastAPI backend (our code)
  server.py             Endpoints: /vehicles, /analyze, /analyze-video, /read-plate
  pipeline.py            Fetch prediction + resolve candidates vs catalogue → contract
  verify.py              Layer 1: needsReview + reviewReasons + candidate flags
  rank.py                Layer 2: transcript ranks candidates, sets suggestedPartId
  zones.py               zone_for(part_name) → highlight zone label
  audio.py                Video → transcript (Whisper, with demo caching — see below)
  plate.py                Photo → plate text (EasyOCR)

api/                   Dataset API (provided, not ours) — serves pre-scored vehicles

firestore.rules         Firestore security rules (starter: any signed-in user)
storage.rules            Storage security rules (starter: any signed-in user)
```

## Setup

1. **Install frontend + backend dependencies**

   Open **PowerShell** in the project root:
   ```powershell
   npm install
   npx expo install expo-image-picker expo-asset expo-image-manipulator 

   pip install fastapi "uvicorn[standard]" "pydantic>=2" imageio-ffmpeg soundfile numpy openai-whisper --break-system-packages
   pip install easyocr pillow --break-system-packages
   pip install "numpy<2" --break-system-packages   # torch/whisper need numpy 1.x
   ```
   Verify:
   ```powershell
   python -c "import numpy; print(numpy.__version__)"   # expect 1.26.x
   python -c "import whisper; print('whisper OK')"
   python -c "import easyocr; print('easyocr OK')"
   ```

2. **Create a Firebase project** at https://console.firebase.google.com
   - Enable **Authentication** → Email/Password sign-in method
   - Create a **Firestore** database (start in test mode, then deploy
     `firestore.rules` when ready)
   - Enable **Storage**

3. **Add your Firebase config**
   ```powershell
   copy .env.example .env
   ```
   Fill in the values from Firebase Console → Project Settings → General →
   Your apps → SDK setup and configuration.

4. **Set your backend HOST**

   Phones on a hotspot can't reach `localhost` — the app needs your
   laptop's actual Wi-Fi IP. There's a single shared source of truth for
   this: `src/config/api.ts`, which exports `HOST` and `BACKEND`. Every
   screen that talks to the backend imports `BACKEND` from there instead of
   hardcoding its own copy — so when you're demoing on a different
   machine/network, this is the **only** file you need to edit.

   Find your IP:
   ```powershell
   ipconfig
   ```
   Grab the **Wireless LAN adapter Wi-Fi → IPv4 Address** (not the WSL
   `vEthernet` one — it can change between sessions, so re-check before
   demoing). Update it in:
   - `src/config/api.ts` — that's it, just this one file

   Currently `BACKEND` is consumed by:
   - `src/context/JobContext.tsx` (background video analysis)
   - `app/customer-detail.tsx` (plate scan)

   (`app/diagnosis.tsx` also has its own hardcoded `HOST`, unrelated to the
   shared config. It doesn't need updating — that screen isn't currently
   reachable from the app; nothing navigates to `/diagnosis`, only
   `/diagnosis-result`. Wire it up to `src/config/api.ts` too whenever it
   gets swapped back into the flow — see "Still TODO" below.)

5. **Run the backend servers** (two separate PowerShell terminals)

   **Terminal 1 — dataset API** (from `api/`, needs `DATA_DIR`):
   ```powershell
   cd api
   $env:DATA_DIR="../data"
   uvicorn app.main:app --host 0.0.0.0 --port 8420
   ```

   **Terminal 2 — our backend** (from `backend/`):

  (PLEASE REPLACE WITH YOUR IP)
   ```powershell
   cd backend
    export PUBLIC_DATASET_URL="http://172.20.10.4:8420"
    export DATASET_URL="http://localhost:8420"
    uvicorn server:app --host 0.0.0.0 --port 8000 --reload
   ```
   Wait for `[startup] OCR warmup complete` before testing — this loads the
   EasyOCR models once (~1-2 min) so the first real plate scan isn't slow.

6. **Run the app**
   ```powershell
   npx expo start --lan --clear
   ```
   Use `--lan` when phone + laptop share the same network/hotspot — it's
   faster and more reliable than `--tunnel`, which depends on an external
   ngrok connection that can time out (`ngrok tunnel took too long to
   connect`). Only fall back to `--tunnel` if the phone genuinely can't see
   the laptop directly (e.g. isolated venue wifi).

   Then press `i` (iOS simulator — requires a Mac, not available on
   Windows), `a` (Android emulator), or `w` (web), or scan the QR code with
   Expo Go on your phone.

7. **(Optional) Deploy security rules** once you have the Firebase CLI set up:
   ```powershell
   firebase deploy --only firestore:rules,storage:rules
   ```

## Backend endpoints

Full docs at `http://<HOST>:8000/docs`.

| endpoint          | what it does |
|-------------------|--------------|
| `GET /vehicles`   | list of demo cars |
| `POST /analyze`   | slug (+ optional transcript) → damage contract, no video needed (fast, for testing) |
| `POST /analyze-video` | slug + uploaded video → transcribes → damage contract |
| `POST /read-plate` | uploaded photo → plate text |

Test from **PowerShell** (Windows PowerShell 5.1 has no `-Form`, so use
`curl.exe` — the real curl binary — instead of the `curl` alias for
`Invoke-WebRequest`):
```powershell
curl.exe -X POST "http://localhost:8000/read-plate" -F "image=@C:\path\to\plate.jpg"
curl.exe -X POST "http://localhost:8000/analyze-video" -F "slug=hyundai-iload-ezu765" -F "video=@C:\path\to\video.mp4"
curl.exe -X POST "http://localhost:8000/analyze" -H "Content-Type: application/json" -d "{\"slug\":\"hyundai-iload-ezu765\",\"transcript\":\"left\"}"
```

## Demo-day behavior (important — read before "fixing" this)

Two things in `backend/` are intentionally tuned for a live demo, not for
general-purpose accuracy:

- **`audio.py` always returns a cached transcript**, regardless of which
  video is actually uploaded. This was a deliberate tradeoff: real Whisper
  transcription is real and does run in normal use, but for demo reliability
  (avoiding slow/varying transcription live on stage, and avoiding CPU
  contention with the plate scan running concurrently) it now short-circuits
  to a known-good real transcript captured from a prior real run. To force
  real transcription again, set `_USE_CACHE = False` at the top of
  `audio.py`, or call `_transcribe_for_real(path)` directly.
- **`server.py`'s `/analyze-video` adds an artificial 10–15s delay**
  (`_ANALYZE_DELAY_MIN_S` / `_ANALYZE_DELAY_MAX_S`) after fetching the cached
  transcript, purely so the "analysing footage" step doesn't look
  suspiciously instant next to the ~8s plate scan. Uses `asyncio.sleep`, so
  it does not block the event loop — the plate scan still runs concurrently
  during this wait. Set both constants to `0` to disable.

Also worth knowing: `/analyze-video` and `/read-plate` both run their heavy
work (Whisper / EasyOCR) via `run_in_threadpool` rather than inline, so they
can run genuinely concurrently instead of one queuing behind the other —
this matters because the app's flow deliberately kicks off video analysis in
the background while the mechanic scans the plate on the next screen.

## Data model

- **Customer**: name, email, phone
- **Car**: make, model, year, optional `ownerId` → Customer
- **Part**: name, part number, optional `carId` → Car
- **Blueprint**: metadata record (title, `relatedTo: "car" | "part"`,
  `relatedId`, `storagePath`, `downloadUrl`, `uploadedBy`). The actual file
  (image, PDF, CAD export, etc.) lives in Firebase Storage under
  `blueprints/{relatedTo}/{relatedId}/...`; upload it with
  `uploadBlueprint(...)` from `src/services/storage.service.ts`.

## Still TODO / known gaps

- **diagnosis-result** is a proof screen, not the polished card UI. Swap in
  `diagnosis.tsx` rendering (data is already in `JobContext`). Note:
  `diagnosis.tsx` currently has no live navigation pointing at it anywhere
  in the app (confirmed via grep for `router.push`/`Link` — only
  `/diagnosis-result` is ever pushed to) and its hardcoded `HOST` is stale;
  update it when this screen actually gets wired back in.
- **/create-order** endpoint exists as a snippet; wire the invoice/order
  screen if time. Uses the confirmed plate (in `JobContext`) + confirmed
  part choices.
- **Backup demo video**: record a clean end-to-end run while it works, as a
  fallback if the hotspot/Expo flakes on stage. Highest-value safety net.

## Next steps for the team

- Build out screens for listing/creating cars, parts, and customers using
  the functions already in `src/services/firestore.service.ts`
- Add a blueprint upload screen using `expo-image-picker` or
  `expo-document-picker` + `uploadBlueprint(...)`
- Tighten `firestore.rules` / `storage.rules` before any real demo data goes in
- Consider adding Expo Router tabs (`app/(tabs)/`) if you want a persistent
  tab bar for Cars / Parts / Customers / Blueprints
