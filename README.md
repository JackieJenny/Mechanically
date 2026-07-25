# Hackathon App

React Native (Expo) + Firebase starter for car/part blueprint tracking with
customer records and login.

## Stack

- **Expo** + **Expo Router** (file-based navigation, TypeScript)
- **Firebase**: Auth (login), Firestore (customers, cars, parts, blueprint
  metadata), Storage (blueprint files)

## Project structure

```
app/                  Screens (Expo Router - each file is a route)
  _layout.tsx          Root navigation stack
  index.tsx            Dashboard (protected - redirects to /login if signed out)
  login.tsx            Log in / sign up

src/
  config/firebase.ts    Firebase SDK init (reads keys from env)
  services/
    auth.service.ts      signUp, logIn, logOut, subscribeToAuthChanges
    firestore.service.ts CRUD for customers, cars, parts, blueprint metadata
    storage.service.ts   uploadBlueprint, deleteBlueprintFile
  types/index.ts         Customer, Car, Part, Blueprint interfaces
  hooks/useAuth.ts        Current-user hook

firestore.rules         Firestore security rules (starter: any signed-in user)
storage.rules            Storage security rules (starter: any signed-in user)
```

## Setup

1. **Install dependencies**
   ```
   npm install

   pip install fastapi "uvicorn[standard]" "pydantic>=2" imageio-ffmpeg soundfile numpy openai-whisper
   ```

2. **Create a Firebase project** at https://console.firebase.google.com
   - Enable **Authentication** → Email/Password sign-in method
   - Create a **Firestore** database (start in test mode, then deploy
     `firestore.rules` when ready)
   - Enable **Storage**

3. **Add your Firebase config**
   ```
   cp .env.example .env
   ```
   Fill in the values from Firebase Console → Project Settings → General →
   Your apps → SDK setup and configuration.

4. **Run the app**
   ```
   npm start
   ```
   Then press `i` (iOS simulator), `a` (Android emulator), or `w` (web), or
   scan the QR code with Expo Go on your phone.

5. **(Optional) Deploy security rules** once you have the Firebase CLI set up:
   ```
   firebase deploy --only firestore:rules,storage:rules
   ```

6. ``` 
cd api
$env:DATA_DIR="..\data"
uvicorn app.main:app --port 8420
    ```

## Data model

- **Customer**: name, email, phone
- **Car**: make, model, year, optional `ownerId` → Customer
- **Part**: name, part number, optional `carId` → Car
- **Blueprint**: metadata record (title, `relatedTo: "car" | "part"`,
  `relatedId`, `storagePath`, `downloadUrl`, `uploadedBy`). The actual file
  (image, PDF, CAD export, etc.) lives in Firebase Storage under
  `blueprints/{relatedTo}/{relatedId}/...`; upload it with
  `uploadBlueprint(...)` from `src/services/storage.service.ts`.

## Next steps for the team

- Build out screens for listing/creating cars, parts, and customers using
  the functions already in `src/services/firestore.service.ts`
- Add a blueprint upload screen using `expo-image-picker` or
  `expo-document-picker` + `uploadBlueprint(...)`
- Tighten `firestore.rules` / `storage.rules` before any real demo data goes in
- Consider adding Expo Router tabs (`app/(tabs)/`) if you want a persistent
  tab bar for Cars / Parts / Customers / Blueprints
