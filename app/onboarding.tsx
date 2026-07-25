import { useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  ScrollView,
  TouchableWithoutFeedback,
  Keyboard,
  Platform,
  ActivityIndicator,
} from "react-native";
import { router } from "expo-router";
import { saveWorkshopProfile } from "@/services/workshop.service";
import { seedDemoCar } from "@/services/firestore.service";
import { auth } from "@/config/firebase";

export default function OnboardingScreen() {
  const [businessName, setBusinessName] = useState("");
  const [gstNumber, setGstNumber] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function validate(): string | null {
    if (!businessName.trim()) return "Enter your business name.";
    if (!gstNumber.trim()) return "Enter your GST number.";
    if (!phoneNumber.trim()) return "Enter a phone number.";
    if (!address.trim()) return "Enter your business address.";
    return null;
  }

async function handleContinue() {
    setError(null);
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    setSaving(true);
    try {
      await saveWorkshopProfile({
        businessName: businessName.trim(),
        gstNumber: gstNumber.trim(),
        phoneNumber: phoneNumber.trim(),
        address: address.trim(),
      });

      // seed the demo "evidence" car so the new account's dashboard isn't empty
      const uid = auth.currentUser?.uid;
      if (uid) await seedDemoCar(uid).catch(() => {});

      router.replace("/onboarding-complete");
    } catch (err: any) {
      setError(err?.message ?? "Couldn't save your details. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.title}>Set up your workshop</Text>
          <Text style={styles.subtitle}>
            Tell us about your business. These details appear on your parts
            invoices. You can update them later.
          </Text>

          {error && (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <TextInput
            style={styles.input}
            placeholder="Business name"
            placeholderTextColor="#999"
            value={businessName}
            onChangeText={setBusinessName}
            editable={!saving}
          />
          <TextInput
            style={styles.input}
            placeholder="GST number"
            placeholderTextColor="#999"
            autoCapitalize="characters"
            value={gstNumber}
            onChangeText={setGstNumber}
            editable={!saving}
          />
          <TextInput
            style={styles.input}
            placeholder="Phone number"
            placeholderTextColor="#999"
            keyboardType="phone-pad"
            value={phoneNumber}
            onChangeText={setPhoneNumber}
            editable={!saving}
          />
          <TextInput
            style={[styles.input, styles.multilineInput]}
            placeholder="Business address"
            placeholderTextColor="#999"
            multiline
            numberOfLines={3}
            value={address}
            onChangeText={setAddress}
            editable={!saving}
          />

          <Pressable style={styles.button} onPress={handleContinue} disabled={saving}>
            {saving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>Continue</Text>
            )}
          </Pressable>
        </ScrollView>
      </TouchableWithoutFeedback>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: "center", padding: 24, gap: 12 },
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
    color: "#000",
  },
  multilineInput: { height: 80, textAlignVertical: "top" },
  button: {
    backgroundColor: "#5B4FE5",
    borderRadius: 8,
    padding: 14,
    alignItems: "center",
    marginTop: 8,
  },
  buttonText: { color: "#fff", fontWeight: "600", fontSize: 16 },
});
