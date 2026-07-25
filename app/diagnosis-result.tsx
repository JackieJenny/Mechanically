import { useEffect } from "react";
import { View, Text, StyleSheet, Pressable, ActivityIndicator } from "react-native";
import { router } from "expo-router";
import { useAuth } from "@/hooks/useAuth";
import { CarModelViewer } from "@/components/CarModelViewer";

// TODO: swap for the actual model tied to this diagnosis result once
// vehicle-specific models exist. For MVP this can stay a single shared glb.
// import CarModelAsset from "@/assets/models/hyundai_iload_compressed.glb";
import CarModelAsset from "@/assets/models/V2WireframedV2NEWabsoluteGIGAinsanelydecimatedhyundai.glb";


export default function DiagnosisResultScreen() {
  const { initializing, isLoggedIn } = useAuth();

  useEffect(() => {
    if (!initializing && !isLoggedIn) {
      router.replace("/login");
    }
  }, [initializing, isLoggedIn]);

  if (initializing) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }

  if (!isLoggedIn) {
    return null;
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Diagnosis Result</Text>

      <View style={styles.modelWrapper}>
        <CarModelViewer source={CarModelAsset}/>
        {/* Part highlight markers / tap targets will sit here as
            absolutely-positioned views on top of the model, once the
            model has named meshes to hit-test against. */}
      </View>

      <Text style={styles.subtitle}>Parts summary UI goes here.</Text>

      <Pressable style={styles.button} onPress={() => router.replace("/")}>
        <Text style={styles.buttonText}>Back to Dashboard</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, gap: 16 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 22, fontWeight: "600" },
  modelWrapper: {
    height: 420,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#f2f2f2",
  },
  subtitle: { fontSize: 15, color: "#555" },
  button: {
    backgroundColor: "#111",
    borderRadius: 8,
    padding: 14,
    alignItems: "center",
    marginTop: 8,
  },
  buttonText: { color: "#fff", fontWeight: "600", fontSize: 16 },
});
