// app/diagnosis-result.tsx — PROOF-OF-WORKING view (make it pretty later).
// Reads straight from the shared JobContext: the plate captured on the plate
// page, and the contract from the background video analysis. Dumps the key
// facts so you can confirm the whole chain ran: video -> transcript -> parts
// -> zones, plus the OCR'd plate.
import { useEffect } from "react";
import { View, Text, ScrollView, StyleSheet, Pressable, ActivityIndicator } from "react-native";
import { router } from "expo-router";
import { useAuth } from "@/hooks/useAuth";
import { useJob } from "@/context/JobContext";

export default function DiagnosisResultScreen() {
  const { initializing, isLoggedIn } = useAuth();
  const { plate, contract, analyzing, analyzeError, reset } = useJob();

  useEffect(() => {
    if (!initializing && !isLoggedIn) router.replace("/login");
  }, [initializing, isLoggedIn]);

  if (initializing) return <View style={styles.center}><ActivityIndicator /></View>;
  if (!isLoggedIn) return null;

  const parts = contract?.damagedParts ?? [];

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

          {/* parts + zones */}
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

      <Pressable style={styles.reset} onPress={() => { reset(); router.replace("/"); }}>
        <Text style={styles.resetText}>Start over</Text>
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
  reset: { marginTop: 28, padding: 14, borderWidth: 1, borderColor: "#ccc", borderRadius: 8, alignItems: "center" },
  resetText: { fontSize: 15, fontWeight: "600" },
});
