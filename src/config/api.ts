// src/config/api.ts
//
// Single source of truth for the backend's address. Update HOST here only —
// every screen that talks to the backend imports BACKEND from this file
// instead of hardcoding its own copy of the IP.
//
// Why this matters: the phone can't reach `localhost`, so it needs the
// laptop's actual Wi-Fi IPv4 address. That address changes depending on
// which laptop/network you're demoing from, and previously had to be
// updated in two separate files by hand (JobContext.tsx and
// customer-detail.tsx) — easy to miss one and get confusing "network
// request failed" errors on only part of the app.
// (app/diagnosis.tsx also has its own hardcoded HOST, but that screen isn't
// currently reachable from the app — nothing navigates to it. Update it to
// use this shared config too whenever it gets wired back into the flow.)
//
// HOW TO FIND THE RIGHT VALUE:
//   Windows:  ipconfig            -> use the Wi-Fi adapter's IPv4 Address
//   Mac:      ipconfig getifaddr en0   (or check System Settings > Wi-Fi)
// Do NOT use 127.0.0.1 / localhost — the phone is a separate device and
// can't resolve those. Must be reachable from the phone's network (same
// hotspot/Wi-Fi as the laptop running the backend).


<<<<<<< HEAD
export const HOST = "172.20.10.4"; // <-- change this before demoing on a different machine/network
=======
export const HOST = "172.20.10.7"; // <-- change this before demoing on a different machine/network
>>>>>>> origin

export const BACKEND = `http://${HOST}:8000`;
export const DATASET_API = `http://${HOST}:8420`; // if any screen needs the dataset API directly
