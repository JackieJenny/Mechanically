import { useEffect } from "react";
import { View, Text, StyleSheet, Pressable, ActivityIndicator } from "react-native";
import { router } from "expo-router";
import { useAuth } from "@/hooks/useAuth";
import { logOut } from "@/services/auth.service";

export default function DashboardScreen() {
  const { user, initializing, isLoggedIn } = useAuth();

  useEffect(() => {
    if (!initializing && !isLoggedIn) {
      router.replace("/signup");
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
    // Redirect effect above will kick in; render nothing meanwhile.
    return null;
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Welcome{user?.email ? `, ${user.email}` : ""}</Text>
      <Text style={styles.subtitle}>
        This is your team's starting point. Wire up screens here for cars, parts,
        blueprints, and customers using the services in src/services.
      </Text>

      <Pressable style={styles.button} onPress={() => router.push("/file-upload")}>
        <Text style={styles.buttonText}>Continue to Upload</Text>
      </Pressable>

      <Pressable style={styles.secondaryButton} onPress={() => logOut()}>
        <Text style={styles.secondaryButtonText}>Log Out</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, gap: 16, justifyContent: "center" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 22, fontWeight: "600" },
  subtitle: { fontSize: 15, color: "#555", lineHeight: 22 },
  button: {
    backgroundColor: "#111",
    borderRadius: 8,
    padding: 14,
    alignItems: "center",
    marginTop: 8,
  },
  buttonText: { color: "#fff", fontWeight: "600", fontSize: 16 },
  secondaryButton: { padding: 14, alignItems: "center" },
  secondaryButtonText: { color: "#111", fontSize: 14 },
});