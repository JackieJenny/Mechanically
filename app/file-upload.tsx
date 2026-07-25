// app/file-upload.tsx — video capture page.
// Two ways in: record live (native camera) or pick from camera roll (videos).
// On selection we kick the analysis off in the BACKGROUND and move straight to
// the plate page, so the (slow) API runs while the mechanic enters the plate.
import { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ActivityIndicator,
} from "react-native";
import { router } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { Feather } from "@expo/vector-icons";
import { useAuth } from "@/hooks/useAuth";
import { useJob } from "@/context/JobContext";
import StepProgress from "../components/StepProgress";

// ---------------------------------------------------------------------------
// Design tokens — a "blueprint" system: this app already calls its uploaded
// reference files "Blueprints", so the capture screen leans into literal
// technical-drawing language (paper ground, navy ink, registration marks,
// a numbered sequence) instead of a generic dark-card mobile template.
// ---------------------------------------------------------------------------
const color = {
  ink: "#000000",
  inkSoft: "#000000",
  slate: "#000000",
  amber: "#5B4FE5",
  white: "#FFFFFF",
};

export default function FileUploadScreen() {
  const { initializing, isLoggedIn } = useAuth();
  const { startVideoAnalysis } = useJob();
  const [busy, setBusy] = useState(false);
  // TODO: wire this to real flow state if the upload flow becomes stateful later.
  const currentStep = 0;

  useEffect(() => {
    if (!initializing && !isLoggedIn) router.replace("/login");
  }, [initializing, isLoggedIn]);

  // shared: got a video uri -> start background analysis, go to plate page
  function handleVideo(uri: string) {
    startVideoAnalysis(uri); // fire-and-forget; runs while on next page
    router.push("/customer-detail"); // the plate page
  }

  async function recordLive() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return;
    setBusy(true);
    try {
      const res = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Videos,
        videoMaxDuration: 60,
      });
      if (!res.canceled) handleVideo(res.assets[0].uri);
    } finally {
      setBusy(false);
    }
  }

  async function pickFromRoll() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    setBusy(true);
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Videos, // camera roll, videos only
        quality: 1,
      });
      if (!res.canceled) handleVideo(res.assets[0].uri);
    } finally {
      setBusy(false);
    }
  }

  if (initializing)
    return (
      <View style={styles.center}>
        <ActivityIndicator color={color.ink} />
      </View>
    );
  if (!isLoggedIn) return null;

  return (
    <View style={styles.container}>
      {/* faint blueprint grid, purely decorative */}
      <View style={styles.gridOverlay} pointerEvents="none">
        {Array.from({ length: 8 }).map((_, i) => (
          <View key={`h-${i}`} style={[styles.gridLineH, { top: i * 48 }]} />
        ))}
      </View>

      <View style={styles.content}>
        <Text style={styles.eyebrow}>STEP 1 · WALKAROUND</Text>
        <Text style={styles.title}>Capture the{"\n"}damage</Text>
        <Text style={styles.subtitle}>
          Record a walk around and describe the damage out loud, or choose a
          clip from your camera roll.
        </Text>

        <View style={styles.buttonGroup}>
          <Pressable
            style={({ pressed }) => [
              styles.button,
              pressed && styles.pressedDim,
            ]}
            onPress={recordLive}
            disabled={busy}
          >
            <View style={styles.iconWrapPrimary}>
              <Feather name="video" size={22} color={color.white} />
            </View>
            <View style={styles.buttonTextWrap}>
              <Text style={styles.buttonText}>Record Live</Text>
              <Text style={styles.buttonSubtext}>
                Narrate the walkaround as you film
              </Text>
            </View>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.buttonAlt,
              pressed && styles.pressedDim,
            ]}
            onPress={pickFromRoll}
            disabled={busy}
          >
            <View style={styles.iconWrapSecondary}>
              <Feather name="image" size={22} color={color.ink} />
            </View>
            <View style={styles.buttonTextWrap}>
              <Text style={styles.buttonAltText}>Upload Photo</Text>
              <Text style={styles.buttonAltSubtext}>
                Choose an existing clip from your camera roll
              </Text>
            </View>
          </Pressable>
        </View>

        {busy ? (
          <ActivityIndicator style={styles.spinner} color={color.ink} />
        ) : null}
      </View>

      <View style={styles.spacer} />

      <View style={styles.progressWrap}>
        <StepProgress
          steps={["Upload", "Plate Scan", "Save to Dashboard"]}
          currentStep={currentStep}
        />
      </View>
    </View>
  );
}

// Small registration-mark corners, echoing technical-drawing crop marks.
function CornerMarks({ tone }: { tone: "light" | "dark" }) {
  const c = tone === "light" ? "rgba(255,255,255,0.5)" : "rgba(21,44,70,0.3)";
  return (
    <>
      <View style={[styles.cornerTL, { borderColor: c }]} />
      <View style={[styles.cornerBR, { borderColor: c }]} />
    </>
  );
}

const RADIUS = 18;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 24,
  },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  gridOverlay: { ...StyleSheet.absoluteFillObject },
  gridLineH: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 1,
  },

  content: { paddingTop: 28 },
  eyebrow: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.5,
    color: color.amber,
    marginBottom: 10,
  },
  title: {
    fontSize: 40,
    lineHeight: 44,
    fontWeight: "800",
    color: color.ink,
    letterSpacing: -0.5,
    marginBottom: 14,
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 23,
    color: color.slate,
    maxWidth: 320,
    marginBottom: 32,
  },

  buttonGroup: { width: "100%" },
  button: {
    backgroundColor: color.ink,
    borderRadius: RADIUS,
    paddingVertical: 20,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 14,
    position: "relative",
  },
  buttonAlt: {
    backgroundColor: color.white,
    borderRadius: RADIUS,
    borderWidth: 1.5,
    borderColor: color.ink,
    paddingVertical: 20,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    position: "relative",
  },
  pressedDim: { opacity: 0.85 },

  iconWrapPrimary: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrapSecondary: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonTextWrap: { flex: 1 },
  buttonText: {
    fontSize: 17,
    fontWeight: "700",
    color: color.white,
    marginBottom: 2,
  },
  buttonSubtext: { fontSize: 13, color: "rgba(255,255,255,0.72)" },
  buttonAltText: {
    fontSize: 17,
    fontWeight: "700",
    color: color.ink,
    marginBottom: 2,
  },
  buttonAltSubtext: { fontSize: 13, color: color.slate },

  cornerTL: {
    position: "absolute",
    top: 8,
    left: 8,
    width: 10,
    height: 10,
    borderTopWidth: 1.5,
    borderLeftWidth: 1.5,
  },
  cornerBR: {
    position: "absolute",
    bottom: 8,
    right: 8,
    width: 10,
    height: 10,
    borderBottomWidth: 1.5,
    borderRightWidth: 1.5,
  },

  spinner: { marginTop: 16, alignSelf: "center" },
  spacer: { flex: 0.5, minHeight: 20 },
  progressWrap: { paddingBottom: 8, paddingTop: 12 },
});
