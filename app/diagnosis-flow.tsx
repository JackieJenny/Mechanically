// app/diagnosis-flow.tsx — car (from dashboard) -> diagnosis -> confirm parts -> invoice.
//
// Designed around trust, per the Partly brief:
//  • "we did the work": confident parts arrive already identified & selected —
//    the mechanic just confirms (the spanner already in hand).
//  • "you're in control": ambiguous / low-confidence parts are openly flagged
//    "needs your call" — admitting uncertainty is what earns a sceptic's trust.
//  • "it's a real part you can order": each part shows that it's a genuine OEM
//    part + availability. The OEM number is present as PROOF (labelled,
//    understated), not hero text — a mechanic can't eyeball a part number.
//
// One action: "Send to invoice" hands the confirmed lines to the invoice page.
// No inline invoice / no double-confirm. Reads `slug` (+ optional plate) from
// route params; runs standalone with a default slug if none passed.
import { useEffect, useState } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet, ActivityIndicator } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useAuth } from "@/hooks/useAuth";
import { BACKEND } from "@/config/api";
import { CarModelViewer } from "@/components/CarModelViewer";
import CarModelAsset from "@/assets/models/V2WireframedV2NEWabsoluteGIGAinsanelydecimatedhyundai.glb";



type Candidate = {
  partId: string; partName?: string; displayName?: string; oemNumber?: string;
  isOrderable?: boolean; flags?: string[]; matchReason?: string | null; confidence?: string;
};
type Area = {
  area: string; zone?: string | null; damageReason?: string;
  needsReview?: boolean; reviewReasons?: string[];
  suggestedPartId?: string | null; candidates: Candidate[];
};
type Contract = { vehicle?: any; transcript?: string | null; damagedParts?: Area[] };
type Sel = { partId: string; include: boolean };

export default function DiagnosisFlowScreen() {
  const { initializing, isLoggedIn } = useAuth();
  const params = useLocalSearchParams<{ slug?: string; plate?: string; transcript?: string; carId?: string }>();
  const slug = params.slug || "hyundai-iload-ezu765";
  const plate = params.plate || "";
  const transcript = params.transcript || "left";
  const carId = params.carId;   // add to the useLocalSearchParams destructure/reads

  const [contract, setContract] = useState<Contract | null>(null);
  const [sel, setSel] = useState<Record<string, Sel>>({});
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState("");

    // NEED THIS TO STOP SCROLL FIGHTING
  const [scrollEnabled, setScrollEnabled] = useState(true);

  useEffect(() => { if (!initializing && !isLoggedIn) router.replace("/login"); }, [initializing, isLoggedIn]);
  useEffect(() => { analyse(); }, [slug]);

  async function analyse() {
    setErr(""); setBusy(true);
    try {
      const res = await fetch(`${BACKEND}/analyze`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, transcript }),
      });
      const c: Contract = await res.json();
      setContract(c);
      const next: Record<string, Sel> = {};
      (c.damagedParts || []).forEach((p) => {
        const def = p.suggestedPartId
          || (p.candidates.find((x) => x.isOrderable) || p.candidates[0] || {}).partId;
        next[p.area] = { partId: def as string, include: true };
      });
      setSel(next);
    } catch (e: any) {
      setErr("Couldn't analyse this vehicle: " + (e?.message || e));
    } finally { setBusy(false); }
  }

  function goToInvoice() {
    const lines = Object.entries(sel)
      .filter(([, v]) => v.include && v.partId)
      .map(([area, v]) => ({ area, partId: v.partId }));
    router.push({
      pathname: "/invoice",
      params: { slug, plate, transcript, carId, lines: JSON.stringify(lines) },
    });
  }

  const pick = (area: string, partId: string) => setSel((s) => ({ ...s, [area]: { ...s[area], partId } }));
  const toggle = (area: string) => setSel((s) => ({ ...s, [area]: { ...s[area], include: !s[area].include } }));

  if (initializing) return <View style={styles.center}><ActivityIndicator color="#5B4FE5" /></View>;
  if (!isLoggedIn) return null;

  const parts = contract?.damagedParts ?? [];
  const confidentCount = parts.filter((p) => !p.needsReview).length;
  const selectedCount = Object.values(sel).filter((v) => v.include).length;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} scrollEnabled={scrollEnabled}>
      <Text style={styles.h1}>Damage diagnosis</Text>
      {contract?.vehicle && (
        <Text style={styles.sub}>
          {contract.vehicle.make} {contract.vehicle.model} {contract.vehicle.year}{plate ? ` · ${plate}` : ""}
        </Text>
      )}
        <View style={styles.modelWrapper}>
          <CarModelViewer source={CarModelAsset}
          onInteractionStart={() => setScrollEnabled(false)}
          onInteractionEnd={() => setScrollEnabled(true)}
          />
          {/* Part highlight markers / tap targets will sit here as
              absolutely-positioned views on top of the model, once the
              model has named meshes to hit-test against. */}
      </View>
      <View style={styles.container}>

      {contract && (
        <Text style={styles.summary}>
          Identified {parts.length} affected {parts.length === 1 ? "area" : "areas"}
          {confidentCount > 0 ? ` · ${confidentCount} ready to confirm` : ""}
          {parts.length - confidentCount > 0 ? ` · ${parts.length - confidentCount} need your call` : ""}
        </Text>
      )}

      {busy && !contract && (
        <View style={styles.loading}><ActivityIndicator color="#5B4FE5" /><Text style={styles.dim}>Analysing damage…</Text></View>
      )}
      {err ? <Text style={styles.err}>{err}</Text> : null}

      {parts.map((p) => {
        const chosen = sel[p.area];
        const confident = !p.needsReview;
        const chosenCand = p.candidates.find((c) => c.partId === chosen?.partId);
        const ordered = confident
          ? [chosenCand, ...p.candidates.filter((c) => c.partId !== chosen?.partId)].filter(Boolean)
          : p.candidates;
        return (
          <View key={p.area} style={[styles.card, !chosen?.include && styles.cardOff]}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={styles.area}>{p.area}</Text>
                {p.damageReason ? <Text style={styles.reason}>{p.damageReason}</Text> : null}
              </View>
              <Pressable onPress={() => toggle(p.area)} style={styles.tog} hitSlop={8}>
                <View style={[styles.box, chosen?.include && styles.boxOn]}>
                  {chosen?.include && <Text style={styles.tick}>✓</Text>}
                </View>
              </Pressable>
            </View>

            {confident ? (
              <View style={styles.statusConfident}>
                <Text style={styles.statusConfidentText}>✓ Identified — confirm to order</Text>
              </View>
            ) : (
              <View style={styles.statusReview}>
                <Text style={styles.statusReviewText}>Needs your call — {(p.reviewReasons || []).join(", ")}</Text>
              </View>
            )}

            {ordered.map((c: any, idx: number) => {
              const on = chosen?.partId === c.partId;
              const isPrimary = confident && idx === 0;
              return (
                <Pressable key={c.partId} onPress={() => pick(p.area, c.partId)}
                  style={[styles.cand, on && styles.candOn, isPrimary && styles.candPrimary]}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.candName}>{c.displayName || c.partName}</Text>
                    <Text style={styles.trustLine}>
                      {c.isOrderable ? "Genuine OEM part · in stock" : "OEM part · not currently orderable"}
                    </Text>
                    <Text style={styles.oemLabel}>OEM ref <Text style={styles.oemNum}>{c.oemNumber || "—"}</Text></Text>
                    {c.matchReason ? <Text style={styles.matchReason}>✓ {c.matchReason}</Text> : null}
                    {(c.flags || []).includes("low_confidence") && !on ? <Text style={styles.lowConf}>lower confidence</Text> : null}
                  </View>
                  {on && <Text style={styles.tickDark}>✓</Text>}
                </Pressable>
              );
            })}
          </View>
        );
      })}

      {contract && (
        <Pressable style={[styles.primary, selectedCount === 0 && styles.primaryDisabled]}
          onPress={goToInvoice} disabled={busy || selectedCount === 0}>
          <Text style={styles.primaryText}>
            {selectedCount === 0 ? "Select at least one part" : `Send ${selectedCount} part${selectedCount === 1 ? "" : "s"} to invoice`}
          </Text>
        </Pressable>
      )}

      <Pressable style={styles.secondary} onPress={() => router.replace("/")}>
        <Text style={styles.secondaryText}>Back to dashboard</Text>
      </Pressable>
    </View>
    </ScrollView>
  );
}

const P = "#5B4FE5";
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#fff" },
  content: { padding: 20, paddingBottom: 60 },
  // center: { flex: 1, alignItems: "center", justifyContent: "center" },
  h1: { fontSize: 22, fontWeight: "700" },
  sub: { fontSize: 14, color: "#666", marginTop: 2 },
  summary: { fontSize: 13, color: P, fontWeight: "600", marginTop: 10 },
  loading: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 16 },
  dim: { color: "#777", fontSize: 13 },
  err: { color: "#c0392b", marginTop: 10 },

  card: { borderWidth: 1, borderColor: "#e3e3e3", borderRadius: 12, padding: 14, marginTop: 12 },
  cardOff: { opacity: 0.5 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 10 },
  area: { fontSize: 16, fontWeight: "700" },
  reason: { fontSize: 13, color: "#777", marginTop: 2 },
  tog: { padding: 2 },
  box: { width: 26, height: 26, borderWidth: 1.5, borderColor: "#bbb", borderRadius: 6, alignItems: "center", justifyContent: "center" },
  boxOn: { backgroundColor: P, borderColor: P },
  tick: { color: "#fff", fontSize: 16, fontWeight: "700" },

  statusConfident: { backgroundColor: "#e9f7ef", borderRadius: 6, paddingVertical: 5, paddingHorizontal: 9, alignSelf: "flex-start", marginTop: 10 },
  statusConfidentText: { color: "#1c7a44", fontSize: 12, fontWeight: "700" },
  statusReview: { backgroundColor: "#fff3d6", borderRadius: 6, paddingVertical: 5, paddingHorizontal: 9, alignSelf: "flex-start", marginTop: 10 },
  statusReviewText: { color: "#8a5a00", fontSize: 12, fontWeight: "700" },

  cand: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: "#eee", borderRadius: 9, padding: 11, marginTop: 8 },
  candPrimary: { borderColor: "#cfeadb", backgroundColor: "#f6fbf8" },
  candOn: { borderColor: P, backgroundColor: "#f3f2fd" },
  candName: { fontSize: 14, fontWeight: "600" },
  trustLine: { fontSize: 12.5, color: "#2a7", fontWeight: "600", marginTop: 3 },
  oemLabel: { fontSize: 11, color: "#999", marginTop: 3 },
  oemNum: { fontFamily: "monospace", color: "#666" },
  matchReason: { fontSize: 12, color: P, fontWeight: "700", marginTop: 4 },
  lowConf: { fontSize: 11, color: "#8a5a00", marginTop: 3 },
  tickDark: { color: P, fontSize: 18, fontWeight: "700", marginLeft: 8 },

  primary: { backgroundColor: P, borderRadius: 10, padding: 15, alignItems: "center", marginTop: 18 },
  primaryDisabled: { backgroundColor: "#bbb" },
  primaryText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  secondary: { padding: 14, alignItems: "center", marginTop: 18 },
  secondaryText: { color: P, fontWeight: "600" },

  container: { flex: 1, padding: 24, gap: 16 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 22, fontWeight: "600" },
  modelWrapper: {
    height: 420,
    width: "100%" + 20,
    marginHorizontal: -20,
    backgroundColor: "#ffffff",
  },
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
