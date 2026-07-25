// app/customer-detail.tsx — number plate page.
// Three ways to get the plate: take a photo, pick from camera roll, or type it.
// Photo/upload runs the OCR pipeline (/read-plate) and drops the result into an
// editable textbox — like a credit-card scanner: scan fills it, user corrects.
// The video analysis kicked off on the previous page is still running in the
// background; we show its status and only let the user continue once it's done.
import { useEffect, useState } from "react";
import {
  View, Text, StyleSheet, Pressable, ActivityIndicator, TextInput,
} from "react-native";
import { router } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { useAuth } from "@/hooks/useAuth";
import { useJob } from "@/context/JobContext";
import * as ImageManipulator from "expo-image-manipulator";   // <-- add this line

const HOST = "172.20.10.4";              // <-- your laptop Wi-Fi IP
const BACKEND = `http://${HOST}:8000`;

export default function CustomerDetailScreen() {
  const { initializing, isLoggedIn } = useAuth();
  const { plate, setPlate, analyzing, contract, analyzeError } = useJob();
  const [scanning, setScanning] = useState(false);
  const [ocrNote, setOcrNote] = useState("");

  useEffect(() => {
    if (!initializing && !isLoggedIn) router.replace("/login");
  }, [initializing, isLoggedIn]);

  async function runOcr(uri: string) {
    setScanning(true); setOcrNote("");
    try {
      const manipulated = await ImageManipulator.manipulateAsync(
        uri,
        [{ resize: { width: 1000 } }],
        { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG }
      );

      const form = new FormData();
      form.append("image", { uri: manipulated.uri, name: "plate.jpg", type: "image/jpeg" } as any);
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
      // 1 = max quality = a modern phone photo can be 5-12MB, which is slow
      // to upload over a hotspot and was compounding with the server-side
      // event-loop blocking issue. 0.5 keeps plates plenty legible for OCR
      // while cutting upload size (and time) substantially.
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

  if (initializing) return <View style={styles.center}><ActivityIndicator /></View>;
  if (!isLoggedIn) return null;

  const ready = !analyzing && !!contract;

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Vehicle registration</Text>
      <Text style={styles.subtitle}>
        Scan the number plate or type it in while we process the damage footage.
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

      {/* background analysis status */}
      <View style={styles.statusBox}>
        {analyzing && <View style={styles.scanRow}><ActivityIndicator /><Text style={styles.note}>Analysing damage footage…</Text></View>}
        {ready && <Text style={styles.ready}>✓ Analysis complete</Text>}
        {analyzeError && <Text style={styles.err}>Analysis failed: {analyzeError}</Text>}
      </View>

      <Pressable
        style={[styles.continue, !ready && styles.continueDisabled]}
        onPress={() => ready && router.push("/diagnosis-result")}
        disabled={!ready}
      >
        <Text style={styles.continueText}>
          {ready ? "See diagnosis" : "Waiting for analysis…"}
        </Text>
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
  statusBox: { marginTop: 12, minHeight: 24 },
  ready: { color: "#2a7", fontWeight: "600" },
  err: { color: "#c0392b", fontSize: 13 },
  continue: { backgroundColor: "#111", borderRadius: 8, padding: 15, alignItems: "center", marginTop: 12 },
  continueDisabled: { backgroundColor: "#999" },
  continueText: { color: "#fff", fontWeight: "600", fontSize: 16 },
});
