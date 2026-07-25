import { useState } from "react";
import { View, Text, TextInput, Pressable, StyleSheet } from "react-native";
import { router } from "expo-router";

export default function OnboardingScreen() {
  const [businessName, setBusinessName] = useState("");
  const [gstNumber, setGstNumber] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState<string | null>(null);

  function validate(): string | null {
    if (!businessName.trim()) return "Enter your business name.";
    if (!gstNumber.trim()) return "Enter your GST number.";
    if (!phoneNumber.trim()) return "Enter a phone number.";
    if (!address.trim()) return "Enter your business address.";
    return null;
  }

  function handleContinue() {
    setError(null);
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    router.replace("/onboarding-complete");
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Set up your workshop</Text>
      <Text style={styles.subtitle}>
        Tell us about your business. You can update these details later.
      </Text>

      {error && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      <TextInput
        style={styles.input}
        placeholder="Business name"
        value={businessName}
        onChangeText={setBusinessName}
      />
      <TextInput
        style={styles.input}
        placeholder="GST number"
        autoCapitalize="characters"
        value={gstNumber}
        onChangeText={setGstNumber}
      />
      <TextInput
        style={styles.input}
        placeholder="Phone number"
        keyboardType="phone-pad"
        value={phoneNumber}
        onChangeText={setPhoneNumber}
      />
      <TextInput
        style={[styles.input, styles.multilineInput]}
        placeholder="Business address"
        multiline
        numberOfLines={3}
        value={address}
        onChangeText={setAddress}
      />

      <Pressable style={styles.button} onPress={handleContinue}>
        <Text style={styles.buttonText}>Continue</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center", padding: 24, gap: 12 },
  title: { fontSize: 24, fontWeight: "600", textAlign: "center" },
  subtitle: {
    fontSize: 15,
    color: "#555",
    lineHeight: 22,
    textAlign: "center",
    marginBottom: 8,
  },
  errorBanner: {
    backgroundColor: "#fdecea",
    borderRadius: 8,
    padding: 10,
    marginBottom: 4,
  },
  errorText: { color: "#b3261e", fontSize: 14 },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
  },
  multilineInput: { height: 80, textAlignVertical: "top" },
  button: {
    backgroundColor: "#111",
    borderRadius: 8,
    padding: 14,
    alignItems: "center",
    marginTop: 8,
  },
  buttonText: { color: "#fff", fontWeight: "600", fontSize: 16 },
});
