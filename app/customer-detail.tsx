// app/customer-detail.tsx — number plate page.
// Three ways to get the plate: take a photo, pick from camera roll, or type it.
// Photo/upload runs the OCR pipeline (/read-plate) and drops the result into an
// editable textbox — like a credit-card scanner: scan fills it, user corrects.
// The video analysis kicked off on the previous page is still running in the
// background; we show its status and only let the user continue once it's done.
// Once analysis is ready, "Save" writes a Car record to Firestore and returns
// to the dashboard, tagging the new car so it animates in.
import { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  TextInput,
  ScrollView,
} from "react-native";
import { router } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/hooks/useAuth";
import { useJob } from "@/context/JobContext";
import { BACKEND } from "@/config/api"; // shared HOST/IP — edit src/config/api.ts, not here
import { createCarFromJob } from "@/services/firestore.service";

export default function CustomerDetailScreen() {
  const { initializing, isLoggedIn, user } = useAuth();
  const { plate, setPlate, analyzing, contract, analyzeError, reset } =
    useJob();
  const [scanning, setScanning] = useState(false);
  const [ocrNote, setOcrNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    if (!initializing && !isLoggedIn) router.replace("/login");
  }, [initializing, isLoggedIn]);

  // send an image to /read-plate, drop the result into the editable field
  async function runOcr(uri: string) {
    setScanning(true);
    setOcrNote("");
    try {
      const form = new FormData();
      form.append("image", {
        uri,
        name: "plate.jpg",
        type: "image/jpeg",
      } as any);
      const res = await fetch(`${BACKEND}/read-plate`, {
        method: "POST",
        body: form,
      });
      const json = await res.json();
      if (json.plate) {
        setPlate(json.plate); // fills the textbox
        setOcrNote(
          `read "${json.plate}" (${Math.round((json.confidence ?? 0) * 100)}%) — edit if wrong`,
        );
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

  async function handleSave() {
    if (!ready || !user) return;
    setSaving(true);
    setSaveError("");
    try {
      const newCarId = await createCarFromJob({
        plate,
        contract,
        createdBy: user.uid,
      });
      reset();
      router.replace({ pathname: "/", params: { newCarId } });
    } catch (e: any) {
      setSaveError("Couldn't save — try again");
    } finally {
      setSaving(false);
    }
  }

  if (initializing)
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  if (!isLoggedIn) return null;

  const ready = !analyzing && !!contract;

  return (
    <View style={styles.screen}>
      {/* Top bar, matching the "Upload Blueprint" header treatment */}

      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.eyebrow}>STEP 2 · PLATE SCAN</Text>
        <Text style={styles.title}>Log the{"\n"}number plate</Text>
        <Text style={styles.subtitle}>
          Scan the number plate or type it in while we process the damage
          footage.
        </Text>

        <Pressable
          style={({ pressed }) => [
            styles.primaryCard,
            pressed && styles.primaryCardPressed,
          ]}
          onPress={takePhoto}
        >
          <View style={styles.iconBadgeDark}>
            <Ionicons name="camera-outline" size={22} color="#fff" />
          </View>
          <View style={styles.cardTextWrap}>
            <Text style={styles.primaryCardTitle}>Take Photo</Text>
            <Text style={styles.primaryCardSubtitle}>
              Snap the plate to auto-fill it below
            </Text>
          </View>
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.secondaryCard,
            pressed && styles.secondaryCardPressed,
          ]}
          onPress={pickPhoto}
        >
          <View style={styles.iconBadgeLight}>
            <Ionicons name="image-outline" size={22} color="#111" />
          </View>
          <View style={styles.cardTextWrap}>
            <Text style={styles.secondaryCardTitle}>Camera Roll</Text>
            <Text style={styles.secondaryCardSubtitle}>
              Choose an existing photo of the plate
            </Text>
          </View>
        </Pressable>

        {scanning && (
          <View style={styles.scanRow}>
            <ActivityIndicator />
            <Text style={styles.note}>reading plate…</Text>
          </View>
        )}

        <Text style={styles.label}>NUMBER PLATE</Text>
        <TextInput
          style={styles.input}
          value={plate}
          onChangeText={setPlate}
          placeholder="e.g. EZU765"
          placeholderTextColor="#b7b7b7"
          autoCapitalize="characters"
          autoCorrect={false}
        />
        {ocrNote ? <Text style={styles.note}>{ocrNote}</Text> : null}

        {/* background analysis status */}
        <View style={styles.statusBox}>
          {analyzing && (
            <View style={styles.scanRow}>
              <ActivityIndicator />
              <Text style={styles.note}>Analysing damage footage…</Text>
            </View>
          )}
          {ready && (
            <View style={styles.scanRow}>
              <Ionicons name="checkmark-circle" size={18} color="#2a9d5c" />
              <Text style={styles.ready}>Analysis complete</Text>
            </View>
          )}
          {analyzeError && (
            <Text style={styles.err}>Analysis failed: {analyzeError}</Text>
          )}
        </View>

        <Pressable
          style={[
            styles.continue,
            (!ready || saving) && styles.continueDisabled,
          ]}
          onPress={handleSave}
          disabled={!ready || saving}
        >
          <Text style={styles.continueText}>
            {saving ? "Saving…" : ready ? "Save" : "Waiting for analysis…"}
          </Text>
        </Pressable>
        {saveError ? <Text style={styles.err}>{saveError}</Text> : null}

        {/* Step tracker, matching the blueprint upload page */}
        <View style={styles.stepTracker}>
          <StepDot label="Upload" index={1} state="done" />
          <View style={[styles.stepLine, styles.stepLineDone]} />
          <StepDot label="Plate Scan" index={2} state="active" />
          <View style={styles.stepLine} />
          <StepDot label="Save to Dashboard" index={3} state="upcoming" />
        </View>
      </ScrollView>
    </View>
  );
}

function StepDot({
  label,
  index,
  state,
}: {
  label: string;
  index: number;
  state: "done" | "active" | "upcoming";
}) {
  return (
    <View style={styles.stepItem}>
      <View
        style={[
          styles.stepCircle,
          state === "active" && styles.stepCircleActive,
          state === "done" && styles.stepCircleDone,
        ]}
      >
        {state === "done" ? (
          <Ionicons name="checkmark" size={16} color="#fff" />
        ) : (
          <Text
            style={[
              styles.stepNumber,
              state === "active" && styles.stepNumberActive,
            ]}
          >
            {index}
          </Text>
        )}
      </View>
      <Text
        style={[styles.stepLabel, state === "active" && styles.stepLabelActive]}
      >
        {label}
      </Text>
    </View>
  );
}

const PURPLE = "#6C63FF";
const BG = "#F2F2F2";
const INK = "#111111";

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BG },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },

  header: {
    backgroundColor: "#fff",
    paddingTop: 56,
    paddingBottom: 16,
    alignItems: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#e4e4e4",
  },
  headerTitle: { fontSize: 17, fontWeight: "700", color: INK },

  container: { padding: 24, paddingBottom: 48 },

  eyebrow: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.5,
    color: PURPLE,
    marginBottom: 10,
    textTransform: "uppercase",
  },
  title: {
    fontSize: 38,
    lineHeight: 42,
    fontWeight: "800",
    letterSpacing: -0.5,
    color: INK,
    marginBottom: 14,
  },
  subtitle: { fontSize: 15, color: "#555", lineHeight: 22, marginBottom: 24 },

  primaryCard: {
    backgroundColor: INK,
    borderRadius: 20,
    padding: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 14,
  },
  primaryCardPressed: { opacity: 0.85 },
  iconBadgeDark: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#2b2b2b",
    alignItems: "center",
    justifyContent: "center",
  },
  cardTextWrap: { flex: 1 },
  primaryCardTitle: { color: "#fff", fontSize: 18, fontWeight: "800" },
  primaryCardSubtitle: {
    color: "#b9b9b9",
    fontSize: 13,
    marginTop: 3,
    lineHeight: 18,
  },

  secondaryCard: {
    backgroundColor: "#fff",
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: INK,
    padding: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 24,
  },
  secondaryCardPressed: { opacity: 0.7 },
  iconBadgeLight: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#f0f0f0",
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryCardTitle: { color: INK, fontSize: 18, fontWeight: "800" },
  secondaryCardSubtitle: {
    color: "#777",
    fontSize: 13,
    marginTop: 3,
    lineHeight: 18,
  },

  scanRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },

  label: {
    fontSize: 12,
    fontWeight: "800",
    color: "#888",
    letterSpacing: 1,
    marginTop: 8,
    marginBottom: 8,
  },
  input: {
    backgroundColor: "#fff",
    borderWidth: 1.5,
    borderColor: "#dcdcdc",
    borderRadius: 14,
    padding: 16,
    fontSize: 22,
    letterSpacing: 2,
    fontWeight: "700",
    color: INK,
  },
  note: { fontSize: 13, color: "#777" },

  statusBox: { marginTop: 16, minHeight: 24 },
  ready: { color: "#2a9d5c", fontWeight: "700", fontSize: 14 },
  err: { color: "#c0392b", fontSize: 13, marginTop: 4 },

  continue: {
    backgroundColor: PURPLE,
    borderRadius: 16,
    padding: 17,
    alignItems: "center",
    marginTop: 14,
  },
  continueDisabled: { backgroundColor: "#c7c4f5" },
  continueText: { color: "#fff", fontWeight: "800", fontSize: 16 },

  stepTracker: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "center",
    marginTop: 40,
  },
  stepItem: { alignItems: "center", width: 92 },
  stepCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1.5,
    borderColor: "#c9c9c9",
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  stepCircleActive: {
    backgroundColor: PURPLE,
    borderColor: PURPLE,
  },
  stepCircleDone: {
    backgroundColor: "#2a9d5c",
    borderColor: "#2a9d5c",
  },
  stepNumber: { fontSize: 14, fontWeight: "700", color: "#999" },
  stepNumberActive: { color: "#fff" },
  stepLabel: {
    fontSize: 12,
    color: "#999",
    fontWeight: "600",
    textAlign: "center",
  },
  stepLabelActive: { color: INK, fontWeight: "800" },
  stepLine: {
    width: 28,
    height: 1.5,
    backgroundColor: "#d8d8d8",
    marginTop: 17,
  },
  stepLineDone: { backgroundColor: "#2a9d5c" },
});
