// app/diagnosis-result.tsx
import { useEffect, useState } from "react";
import { View, Text, ScrollView, StyleSheet, Pressable, ActivityIndicator, Alert } from "react-native";
import { router } from "expo-router";
import { useAuth } from "@/hooks/useAuth";
import { useJob } from "@/context/JobContext";
import { addCar } from "@/services/firestore.service";

export default function DiagnosisResultScreen() {
  const { initializing, isLoggedIn, user } = useAuth();
  const { plate, contract, analyzing, analyzeError, reset } = useJob();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!initializing && !isLoggedIn) router.replace("/login");
  }, [initializing, isLoggedIn]);

  if (initializing) return <View style={styles.center}><ActivityIndicator /></View>;
  if (!isLoggedIn) return null;

  const parts = contract?.damagedParts ?? [];

  async function handleSaveAndReturn() {
    if (!user || !contract?.vehicle) {
      Alert.alert("Nothing to save", "Vehicle details aren't ready yet.");
      return;
    }

    setSaving(true);
    try {
      await addCar({
        make: contract.vehicle.make ?? "Unknown",
        model: contract.vehicle.model ?? "Unknown",
        year: Number(contract.vehicle.year) || new Date().getFullYear(),
        plateNumber: plate?.trim().toUpperCase() || undefined,
        status: "ready",
        createdBy: user.uid,
      });
      reset();
      router.replace("/");
    } catch (err) {
      console.error("Failed to save car", err);
      Alert.alert("Couldn't save", "Try again in a moment.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Proof of working</Text>

      {/* plate from OCR */}
      <Text style={styles.label}>Number plate (OCR + editable)</Text>
      <Text style={styles.plate}>{plate || "— none captured —"}</Text>

      {/* analysis status */}
      {analyzing && (
        <View style={styles.row}><ActivityIndicator /><Text style={styles.dim}>still analysing…</Text></View>
      )}
      {analyzeError && <Text style={styles.err}>analysis failed: {analyzeError}</Text>}

      {/* vehicle + transcript */}
      {contract && (
        <>
          <Text style={styles.label}>Vehicle</Text>
          <Text style={styles.body}>
            {contract.vehicle?.make} {contract.vehicle?.model} {contract.vehicle?.year}
            {"  "}({contract.vehicle?.slug})
          </Text>

          <Text style={styles.label}>Transcript (Whisper)</Text>
          <Text style={styles.body}>{contract.transcript || "— none —"}</Text>

          <Text style={styles.label}>Damaged parts → zones</Text>
          {parts.length === 0 && <Text style={styles.dim}>no parts returned</Text>}
          {parts.map((p: any, i: number) => {
            const top = (p.candidates ?? []).find((c: any) => c.partId === p.suggestedPartId)
              ?? (p.candidates ?? [])[0];
            return (
              <View key={i} style={styles.card}>
                <View style={styles.cardHead}>
                  <Text style={styles.area}>{p.area}</Text>
                  <Text style={styles.zone}>{p.zone ?? "no zone"}</Text>
                </View>
                {top && (
                  <Text style={styles.partLine}>
                    {top.displayName ?? top.partName} · {top.oemNumber ?? "no OEM"}
                    {top.isOrderable ? "" : " · not orderable"}
                  </Text>
                )}
                {p.needsReview && (
                  <Text style={styles.review}>needs review: {(p.reviewReasons ?? []).join(", ")}</Text>
                )}
                {top?.matchReason && <Text style={styles.match}>{top.matchReason}</Text>}
              </View>
            );
          })}
        </>
      )}

      <Pressable
        style={[styles.save, (!contract || saving) && styles.saveDisabled]}
        onPress={handleSaveAndReturn}
        disabled={!contract || saving}
      >
        {saving
          ? <ActivityIndicator color="#fff" />
          : <Text style={styles.saveText}>Save vehicle & return to dashboard</Text>}
      </Pressable>

      <Pressable style={styles.reset} onPress={() => { reset(); router.replace("/"); }}>
        <Text style={styles.resetText}>Discard & start over</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, paddingTop: 56, gap: 6 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 22, fontWeight: "700", marginBottom: 8 },
  label: { fontSize: 12, fontWeight: "700", color: "#888", marginTop: 16, textTransform: "uppercase", letterSpacing: 0.5 },
  plate: { fontSize: 28, fontWeight: "700", letterSpacing: 3 },
  body: { fontSize: 15, color: "#222" },
  dim: { fontSize: 14, color: "#999" },
  err: { fontSize: 14, color: "#c0392b", marginTop: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 },
  card: { borderWidth: 1, borderColor: "#e2e2e2", borderRadius: 10, padding: 12, marginTop: 8, gap: 3 },
  cardHead: { flexDirection: "row", justifyContent: "space-between" },
  area: { fontSize: 15, fontWeight: "600" },
  zone: { fontSize: 13, color: "#2a7", fontWeight: "600" },
  partLine: { fontSize: 13, color: "#444", fontFamily: "monospace" },
  review: { fontSize: 12, color: "#8a5a00" },
  match: { fontSize: 12, color: "#4C8DFF", fontWeight: "600" },
  save: { marginTop: 28, padding: 15, borderRadius: 8, alignItems: "center", backgroundColor: "#111" },
  saveDisabled: { backgroundColor: "#999" },
  saveText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  reset: { marginTop: 12, padding: 14, borderWidth: 1, borderColor: "#ccc", borderRadius: 8, alignItems: "center" },
  resetText: { fontSize: 15, fontWeight: "600" },
});