import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { JobProvider } from "@/context/JobContext";

export default function RootLayout() {
  return (
    <JobProvider>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerTitleAlign: "center" }}>
        {/* Home + auth/setup: no back arrow, no swipe-back (these are reached via replace) */}
        <Stack.Screen
          name="index"
          options={{ title: "Dashboard", headerBackVisible: false, gestureEnabled: false }}
        />
        <Stack.Screen
          name="login"
          options={{ title: "Log In", headerBackVisible: false, gestureEnabled: false }}
        />
        <Stack.Screen
          name="signup"
          options={{ title: "Sign Up", headerBackVisible: false, gestureEnabled: false }}
        />
        <Stack.Screen
          name="onboarding"
          options={{ title: "Onboarding", headerBackVisible: false, gestureEnabled: false }}
        />
        <Stack.Screen
          name="onboarding-complete"
          options={{ title: "Onboarding", headerBackVisible: false, gestureEnabled: false }}
        />

        {/* Capture flow: file-upload -> customer-detail (back arrow steps through it) */}
        <Stack.Screen name="file-upload" options={{ title: "Upload Video" }} />
        <Stack.Screen name="customer-detail" options={{ title: "Customer Detail" }} />

        {/* Diagnosis flow: diagnosis-flow -> supplier-select -> invoice */}
        <Stack.Screen name="diagnosis-flow" options={{ title: "Diagnosis" }} />
        <Stack.Screen name="supplier-select" options={{ title: "Suppliers" }} />
        <Stack.Screen name="invoice" options={{ title: "Invoice" }} />

        {/* Superseded proof screen; leave a back arrow if it's ever opened */}
        <Stack.Screen name="diagnosis-result" options={{ title: "Diagnosis Result" }} />
      </Stack>
    </JobProvider>
  );
}
