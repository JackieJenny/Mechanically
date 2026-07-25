// app/customer-detail.tsx — number plate page.
// Three ways to get the plate: take a photo, pick from camera roll, or type it.
// Photo/upload runs the OCR pipeline (/read-plate) and drops the result into an
// editable textbox — like a credit-card scanner: scan fills it, user corrects.
//
// On "Add to dashboard": create the car as PENDING and go back to the dashboard.
// The card shows "processing" (the real analysis can take minutes), then flips
// to READY after a few seconds so the mechanic can open its diagnosis. This is
// the "process in the background while you move on" story — so we DON'T make the
// user wait on this screen for analysis to finish.
import { useEffect, useState } from "react";
import {
  View, Text, StyleSheet, Pressable, ActivityIndicator, TextInput,
} from "react-native";
import { router } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { useAuth } from "@/hooks/useAuth";
import { useJob } from "@/context/JobContext";
import { BACKEND } from "@/config/api";  // shared HOST/IP — edit src/config/api.ts, not here
import { addCar, updateCar } from "@/services/firestore.service";
import { auth } from "@/config/firebase";

export default function CustomerDetailScreen() {
  const { initializing, isLoggedIn } = useAuth();
  const { plate, setPlate } = useJob();
  const [scanning, setScanning] = useState(false);
  const [ocrNote, setOcrNote] = useState("");
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (!initializing && !isLoggedIn) router.replace("/login");
  }, [initializing, isLoggedIn]);

  // send an image to /read-plate, drop the result into the editable field
  async function runOcr(uri: string) {
    setScanning(true); setOcrNote("");
    try {
      const form = new FormData();
      form.append("image", { uri, name: "plate.jpg", type: "image/jpeg" } as any);
      const res = await fetch(`${BACKEND}/read-plate`, { method: "POST", body: form });
      const json = await res.json();
      if (json.plate) {
        setPlate(json.plate);                          // fills the textbox
        setOcrNote(`read "${json.plate}" (${Math.round((json.confidence ?? 0) * 100)}%) — edit if wrong`);
      } else {
        setOcrNote("couldn't read a plate — type it in");
      }
    } catch (e: any) {
      setOcrNote("scan failed — type it in");
    } finally {
      setScanning(false);
    }
  }

  async function takePhoto() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return;
    const res = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      // 0.5 keeps plates legible for OCR while cutting upload size/time.
      quality: 0.5,
    });
    if (!res.canceled) runOcr(res.assets[0].uri);
  }

  async function pickPhoto() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.5,
    });
    if (!res.canceled) runOcr(res.assets[0].uri);
  }

  // Create the vehicle as PENDING, schedule the flip to READY, go to dashboard.
  async function addToDashboard() {
    setAdding(true);
    try {
      const uid = auth.currentUser?.uid;
      const carId = await addCar({
        createdBy: uid,
        plateNumber: (plate || "EZU765").toUpperCase(),
        make: "Hyundai",
        model: "iLoad",
        year: 2009,
        status: "pending",
      } as any);

      // fake the "processing in the background" beat, then mark ready
      setTimeout(() => { updateCar(carId, { status: "ready" }).catch(() => {}); }, 5000);

      router.replace("/");   // back to the dashboard (card shows pending → ready)
    } catch (e: any) {
      setOcrNote("couldn't add vehicle — try again");
      setAdding(false);
    }
  }

  if (initializing) return <View style={styles.center}><ActivityIndicator /></View>;
  if (!isLoggedIn) return null;

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Vehicle registration</Text>
      <Text style={styles.subtitle}>
        Scan the number plate or type it in. We'll keep processing the damage
        footage in the background while you carry on.
      </Text>

      <View style={styles.row}>
        <Pressable style={styles.button} onPress={takePhoto}>
          <Text style={styles.buttonText}>Take photo</Text>
        </Pressable>
        <Pressable style={styles.buttonAlt} onPress={pickPhoto}>
          <Text style={styles.buttonAltText}>Camera roll</Text>
        </Pressable>
      </View>

      {scanning && <View style={styles.scanRow}><ActivityIndicator /><Text style={styles.note}>reading plate…</Text></View>}

      <Text style={styles.label}>Number plate</Text>
      <TextInput
        style={styles.input}
        value={plate}
        onChangeText={setPlate}
        placeholder="e.g. EZU765"
        autoCapitalize="characters"
        autoCorrect={false}
      />
      {ocrNote ? <Text style={styles.note}>{ocrNote}</Text> : null}

      <Pressable
        style={[styles.continue, adding && styles.continueDisabled]}
        onPress={addToDashboard}
        disabled={adding}
      >
        {adding ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.continueText}>Add to dashboard</Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, gap: 12, justifyContent: "center" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 22, fontWeight: "600" },
  subtitle: { fontSize: 15, color: "#555", lineHeight: 22 },
  row: { flexDirection: "row", gap: 12, marginTop: 8 },
  button: { flex: 1, backgroundColor: "#111", borderRadius: 8, padding: 14, alignItems: "center" },
  buttonText: { color: "#fff", fontWeight: "600", fontSize: 15 },
  buttonAlt: { flex: 1, borderWidth: 1, borderColor: "#111", borderRadius: 8, padding: 14, alignItems: "center" },
  buttonAltText: { color: "#111", fontWeight: "600", fontSize: 15 },
  scanRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
  label: { fontSize: 13, fontWeight: "700", color: "#555", marginTop: 12 },
  input: {
    borderWidth: 1, borderColor: "#ccc", borderRadius: 8, padding: 14,
    fontSize: 20, letterSpacing: 2, fontWeight: "600",
  },
  note: { fontSize: 13, color: "#777" },
  continue: { backgroundColor: "#111", borderRadius: 8, padding: 15, alignItems: "center", marginTop: 20 },
  continueDisabled: { backgroundColor: "#999" },
  continueText: { color: "#fff", fontWeight: "600", fontSize: 16 },
});
