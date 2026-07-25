import { View, Text, StyleSheet } from "react-native";

export default function OnboardingCompleteScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>You're all set</Text>
      <Text style={styles.subtitle}>Wire up the dashboard redirect here.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 8 },
  title: { fontSize: 22, fontWeight: "600" },
  subtitle: { fontSize: 15, color: "#555" },
});
