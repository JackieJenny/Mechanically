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
import { useAuth } from "@/hooks/useAuth";
import { useJob } from "@/context/JobContext";
import StepProgress from "../components/StepProgress";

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
        <ActivityIndicator />
      </View>
    );
  if (!isLoggedIn) return null;

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>Capture The Damage</Text>
        <Text style={styles.subtitle}>
          Record a walk around and describe the damage out loud, or choose a
          clip from your camera roll.
        </Text>

        <View style={styles.buttonGroup}>
          <Pressable style={styles.button} onPress={recordLive} disabled={busy}>
            <Text style={styles.buttonText}>Record Live</Text>
          </Pressable>

          <Pressable
            style={styles.buttonAlt}
            onPress={pickFromRoll}
            disabled={busy}
          >
            <Text style={styles.buttonAltText}>Upload Photo</Text>
          </Pressable>
        </View>

        {busy ? <ActivityIndicator style={styles.spinner} /> : null}
      </View>

      <View style={styles.spacer} />

      <View style={styles.progressWrap}>
        <StepProgress
          steps={["Upload", "Plate Scan", "Diagnosis"]}
          currentStep={currentStep}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#E4E1EC",
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 24,
  },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  content: {
    paddingTop: 24,
    alignItems: "center",
  },
  title: {
    fontSize: 40,
    fontWeight: "700",
    color: "#17141F",
    textAlign: "center",
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 14,
    color: "#6B6779",
    lineHeight: 20,
    textAlign: "center",
    maxWidth: 280,
    alignSelf: "center",
    marginBottom: 80,
  },
  buttonGroup: {
    width: "100%",
    alignItems: "center",
    marginTop: 8,
  },
  button: {
    backgroundColor: "#000000",
    borderRadius: 12,
    paddingVertical: 50,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 60,
    width: "100%",
    marginHorizontal: 30,
    marginBottom: 16,
  },
  buttonText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 30,
  },
  buttonAlt: {
    borderWidth: 1,
    borderColor: "#17141F",
    borderRadius: 12,
    paddingVertical: 50,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 60,
    width: "100%",
    marginHorizontal: 30,
    backgroundColor: "#FFFFFF",
  },
  buttonAltText: {
    color: "#17141F",
    fontWeight: "700",
    fontSize: 30,
    textAlign: "center",
  },
  spinner: {
    marginTop: 12,
  },
  spacer: {
    flex: 0.5,
    minHeight: 20,
  },
  progressWrap: {
    paddingBottom: 8,
    paddingTop: 12,
  },
});
