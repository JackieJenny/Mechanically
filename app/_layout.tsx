import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { JobProvider } from "@/context/JobContext";

export default function RootLayout() {
  return (
    <JobProvider>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerTitleAlign: "center" }}>
        <Stack.Screen name="index" options={{ title: "Dashboard" }} />
        <Stack.Screen name="login" options={{ title: "Log In" }} />
        <Stack.Screen name="signup" options={{ title: "Sign Up" }} />
        <Stack.Screen name="onboarding" options={{ title: "Onboarding" }} />
        <Stack.Screen name="file-upload" options={{ title: "Upload Blueprint" }} />
        <Stack.Screen name="customer-detail" options={{ title: "Customer Detail" }} />
        <Stack.Screen name="diagnosis-result" options={{ title: "Diagnosis Result" }} />
        <Stack.Screen name="diagnosis-flow" options={{ title: "Diagnosis" }} />
        <Stack.Screen name="invoice" options={{ title: "Invoice" }} />
      </Stack>
    </JobProvider>
  );
}