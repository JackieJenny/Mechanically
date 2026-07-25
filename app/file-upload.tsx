// app/file-upload.tsx — video capture page.
// Two ways in: record live (native camera) or pick from camera roll (videos).
// On selection we kick the analysis off in the BACKGROUND and move straight to
// the plate page, so the (slow) API runs while the mechanic enters the plate.
import { useEffect, useState } from "react";
import { View, Text, StyleSheet, Pressable, ActivityIndicator } from "react-native";
import { router } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { useAuth } from "@/hooks/useAuth";
import { useJob } from "@/context/JobContext";

export default function FileUploadScreen() {
  const { initializing, isLoggedIn } = useAuth();
  const { startVideoAnalysis } = useJob();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!initializing && !isLoggedIn) router.replace("/login");
  }, [initializing, isLoggedIn]);

  // shared: got a video uri -> start background analysis, go to plate page
  function handleVideo(uri: string) {
    startVideoAnalysis(uri);           // fire-and-forget; runs while on next page
    router.push("/customer-detail");   // the plate page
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
    } finally { setBusy(false); }
  }

  async function pickFromRoll() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    setBusy(true);
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Videos,  // camera roll, videos only
        quality: 1,
      });
      if (!res.canceled) handleVideo(res.assets[0].uri);
    } finally { setBusy(false); }
  }

  if (initializing) return <View style={styles.center}><ActivityIndicator /></View>;
  if (!isLoggedIn) return null;

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Capture the damage</Text>
      <Text style={styles.subtitle}>
        Record a walkaround and describe the damage out loud, or choose a clip
        from your camera roll.
      </Text>

      <Pressable style={styles.button} onPress={recordLive} disabled={busy}>
        <Text style={styles.buttonText}>Record live</Text>
      </Pressable>

      <Pressable style={styles.buttonAlt} onPress={pickFromRoll} disabled={busy}>
        <Text style={styles.buttonAltText}>Upload from camera roll</Text>
      </Pressable>

      {busy && <ActivityIndicator style={{ marginTop: 8 }} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, gap: 16, justifyContent: "center" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 22, fontWeight: "600" },
  subtitle: { fontSize: 15, color: "#555", lineHeight: 22 },
  button: { backgroundColor: "#111", borderRadius: 8, padding: 14, alignItems: "center", marginTop: 8 },
  buttonText: { color: "#fff", fontWeight: "600", fontSize: 16 },
  buttonAlt: { borderWidth: 1, borderColor: "#111", borderRadius: 8, padding: 14, alignItems: "center" },
  buttonAltText: { color: "#111", fontWeight: "600", fontSize: 16 },
});
