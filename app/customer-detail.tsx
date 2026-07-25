import { useEffect } from "react";
import { View, Text, StyleSheet, Pressable, ActivityIndicator } from "react-native";
import { router } from "expo-router";
import { useAuth } from "@/hooks/useAuth";

export default function CustomerDetailScreen() {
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
      <Text style={styles.title}>Customer Detail</Text>
      <Text style={styles.subtitle}>
        Customer info UI goes here (wire to firestore.service.ts).
      </Text>

      <Pressable style={styles.button} onPress={() => router.push("/diagnosis-result")}>
        <Text style={styles.buttonText}>Continue to Diagnosis Result</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, gap: 16, justifyContent: "center" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 22, fontWeight: "600" },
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