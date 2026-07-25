// src/services/workshop.service.ts
//
// Saves + loads the workshop business profile (business name, GST number, phone,
// address) collected at onboarding. Firebase Auth only stores email/displayName,
// so these extra fields go in Firestore under the user's uid.
//
// Firestore doc: collection "workshops", doc id = user's uid.

import {
  getFirestore, doc, setDoc, getDoc, serverTimestamp,
} from "firebase/firestore";
import { auth } from "@/config/firebase";

// If your @/config/firebase already exports `db`, you can import that instead.
// getFirestore() with no arg uses the already-initialised default app, so this
// works as long as initializeApp(...) has run in config/firebase.
const db = getFirestore();

export type WorkshopProfile = {
  businessName: string;
  gstNumber: string;
  phoneNumber: string;
  address: string;
};

// Save the profile for the currently-signed-in user.
export async function saveWorkshopProfile(profile: WorkshopProfile): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("Not signed in — can't save workshop profile.");
  await setDoc(
    doc(db, "workshops", uid),
    { ...profile, updatedAt: serverTimestamp() },
    { merge: true },
  );
}

// Load the profile for the currently-signed-in user (null if none saved yet).
export async function getWorkshopProfile(): Promise<WorkshopProfile | null> {
  const uid = auth.currentUser?.uid;
  if (!uid) return null;
  const snap = await getDoc(doc(db, "workshops", uid));
  return snap.exists() ? (snap.data() as WorkshopProfile) : null;
}
