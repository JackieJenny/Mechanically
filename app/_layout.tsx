import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";

export default function RootLayout() {
  return (
    <>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerTitleAlign: "center" }}>
        <Stack.Screen name="index" options={{ title: "Dashboard" }} />
        <Stack.Screen name="login" options={{ title: "Log In" }} />
        <Stack.Screen name="signup" options={{ title: "Sign Up" }} />
        <Stack.Screen name="onboarding" options={{ title: "Onboarding" }} />
        <Stack.Screen name="file-upload" options={{ title: "Upload Blueprint" }} />
        <Stack.Screen name="customer-detail" options={{ title: "Customer Detail" }} />
        <Stack.Screen name="diagnosis-result" options={{ title: "Diagnosis Result" }} />
      </Stack>
    </>
  );
}