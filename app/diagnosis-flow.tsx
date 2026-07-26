// app/diagnosis-flow.tsx — car (from dashboard) -> diagnosis -> confirm parts -> invoice.
//
// Designed around trust, per the Partly brief:
//  • "we did the work": confident parts arrive already identified & selected —
//    the mechanic just confirms (the spanner already in hand).
//  • "you're in control": ambiguous / low-confidence parts are openly flagged
//    "Requires review" — admitting uncertainty is what earns a sceptic's trust.
//  • "it's a real part you can order": each part shows a genuine OEM part +
//    availability + the parts-diagram blueprint, tappable to view full size.
//
// One action: "Send to invoice" hands the confirmed lines to the invoice page.
import { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Image,
  Modal,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/hooks/useAuth";
import { BACKEND } from "@/config/api";
import { CarModelViewer } from "@/components/CarModelViewer";
import CarModelAsset from "@/assets/models/V2WireframedV2NEWabsoluteGIGAinsanelydecimatedhyundai.glb";

type Candidate = {
  partId: string; partName?: string; displayName?: string; oemNumber?: string;
  isOrderable?: boolean; flags?: string[]; matchReason?: string | null; confidence?: string;
  diagramImageUrl?: string; diagramName?: string;
};
type Area = {
  area: string; zone?: string | null; damageReason?: string;
  needsReview?: boolean; reviewReasons?: string[];
  suggestedPartId?: string | null; candidates: Candidate[];
};
type Contract = { vehicle?: any; transcript?: string | null; damagedParts?: Area[] };
type Sel = { partId: string | null; include: boolean };

export default function DiagnosisFlowScreen() {
  const { initializing, isLoggedIn } = useAuth();
  const params = useLocalSearchParams<{ slug?: string; plate?: string; transcript?: string; carId?: string }>();
  const slug = params.slug || "hyundai-iload-ezu765";
  const plate = params.plate || "";
  const transcript = params.transcript || "left";
  const carId = params.carId;

  const [contract, setContract] = useState<Contract | null>(null);
  const [sel, setSel] = useState<Record<string, Sel>>({});
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState("");
  const [zoomUrl, setZoomUrl] = useState<string | null>(null);

  // stops the page scroll from fighting the 3D model's drag gesture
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
      const nextSel: Record<string, Sel> = {};
      const nextOpen: Record<string, boolean> = {};
      (c.damagedParts || []).forEach((p) => {
        const def = p.suggestedPartId
          || (p.candidates.find((x) => x.isOrderable) || p.candidates[0] || {}).partId;
        nextSel[p.area] = { partId: (def as string) ?? null, include: true };
        // auto-expand anything that needs the mechanic's call; collapse the rest
        nextOpen[p.area] = !!p.needsReview;
      });
      setSel(nextSel);
      setOpen(nextOpen);
    } catch (e: any) {
      setErr("Couldn't analyse this vehicle: " + (e?.message || e));
    } finally { setBusy(false); }
  }

  function goToInvoice() {
    const lines = Object.entries(sel)
      .filter(([, v]) => v.include && v.partId)
      .map(([area, v]) => ({ area, partId: v.partId }));
    router.push({
      pathname: "/supplier-select",
      params: { slug, plate, transcript, carId, lines: JSON.stringify(lines) },
    });
  }

  // tapping a candidate toggles it: pick it, or unpick if already selected
  // (lets the mechanic choose "neither" — e.g. they already have the part)
  const pick = (area: string, partId: string) =>
    setSel((s) => ({
      ...s,
      [area]: { ...s[area], partId: s[area]?.partId === partId ? null : partId },
    }));
  const toggleCard = (area: string) => setOpen((o) => ({ ...o, [area]: !o[area] }));

  if (initializing) return <View style={styles.center}><ActivityIndicator color={P} /></View>;
  if (!isLoggedIn) return null;

  const parts = contract?.damagedParts ?? [];
  const confidentCount = parts.filter((p) => !p.needsReview).length;
  const selectedCount = Object.values(sel).filter((v) => v.include && v.partId).length;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} scrollEnabled={scrollEnabled}>
      <Text style={styles.h1}>Review</Text>
      {contract?.vehicle && (
        <Text style={styles.sub}>
          {contract.vehicle.make} {contract.vehicle.model} {contract.vehicle.year}{plate ? ` · ${plate}` : ""}
        </Text>
      )}

      <View style={styles.modelWrapper}>
        <CarModelViewer
          source={CarModelAsset}
          onInteractionStart={() => setScrollEnabled(false)}
          onInteractionEnd={() => setScrollEnabled(true)}
        />
      </View>

      {contract && (
        <Text style={styles.summary}>
          {parts.length} affected {parts.length === 1 ? "area" : "areas"}
          {confidentCount > 0 ? ` · ${confidentCount} ready to confirm` : ""}
          {parts.length - confidentCount > 0 ? ` · ${parts.length - confidentCount} need your call` : ""}
        </Text>
      )}

      {busy && !contract && (
        <View style={styles.loading}><ActivityIndicator color={P} /><Text style={styles.dim}>Analysing damage…</Text></View>
      )}
      {err ? <Text style={styles.err}>{err}</Text> : null}

      {parts.map((p) => {
        const chosen = sel[p.area];
        const confident = !p.needsReview;
        const isOpen = !!open[p.area];
        const chosenCand = p.candidates.find((c) => c.partId === chosen?.partId);
        const ordered = confident
          ? [chosenCand, ...p.candidates.filter((c) => c.partId !== chosen?.partId)].filter(Boolean)
          : p.candidates;

        return (
          <View key={p.area} style={[styles.card, !chosen?.include && styles.cardOff]}>
            {/* header — tap to expand/collapse */}
            <Pressable style={styles.cardHead} onPress={() => toggleCard(p.area)} hitSlop={6}>
              <View style={styles.headIcon}>
                {confident
                  ? <Ionicons name="checkmark-circle" size={22} color={GREEN} />
                  : <Ionicons name="warning" size={22} color={AMBER} />}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.area}>{p.area}</Text>
                <Text style={[styles.tag, confident ? styles.tagOk : styles.tagWarn]}>
                  {confident ? "Strong match" : "Requires review"}
                </Text>
              </View>
              <Ionicons name={isOpen ? "chevron-up" : "chevron-down"} size={20} color="#9a9a9a" />
            </Pressable>

            {isOpen && (
              <View style={styles.cardBody}>
                {p.damageReason ? <Text style={styles.reason}>{p.damageReason}</Text> : null}

                {ordered.map((c: any) => {
                  const on = chosen?.partId === c.partId;
                  return (
                    <Pressable
                      key={c.partId}
                      onPress={() => pick(p.area, c.partId)}
                      style={[styles.cand, on && styles.candOn]}
                    >
                      {/* blueprint thumbnail — tap to open full size */}
                      <Pressable
                        onPress={() => c.diagramImageUrl && setZoomUrl(c.diagramImageUrl)}
                        style={styles.thumbWrap}
                        hitSlop={4}
                      >
                        {c.diagramImageUrl ? (
                          <Image source={{ uri: c.diagramImageUrl }} style={styles.thumb} resizeMode="contain" />
                        ) : (
                          <Ionicons name="image-outline" size={22} color="#c4c4c4" />
                        )}
                      </Pressable>

                      <View style={{ flex: 1 }}>
                        <Text style={styles.candName}>{c.displayName || c.partName}</Text>
                        <Text style={styles.oemLabel}>OEM ref: <Text style={styles.oemNum}>{c.oemNumber || "—"}</Text></Text>
                        <View style={styles.priceRow}>
                          <Text style={styles.trustLine}>
                            {c.isOrderable ? "Genuine OEM part · in stock" : "Aftermarket · in stock"}
                          </Text>
                        </View>
                        {c.matchReason ? <Text style={styles.matchReason}>✓ {c.matchReason}</Text> : null}
                      </View>

                      <View style={[styles.box, on && styles.boxOn]}>
                        {on && <Ionicons name="checkmark" size={16} color="#fff" />}
                      </View>
                    </Pressable>
                  );
                })}
                {!chosen?.partId && (
                  <Text style={styles.noneNote}>None selected — leave unticked if the part's already on hand.</Text>
                )}
              </View>
            )}
          </View>
        );
      })}

      {contract && (
        <Pressable style={[styles.primary, selectedCount === 0 && styles.primaryDisabled]}
          onPress={goToInvoice} disabled={busy || selectedCount === 0}>
          <Text style={styles.primaryText}>
            {selectedCount === 0 ? "Select at least one part" : `Choose suppliers for ${selectedCount} part${selectedCount === 1 ? "" : "s"}`}
          </Text>
        </Pressable>
      )}

      <Pressable style={styles.secondary} onPress={() => router.replace("/")}>
        <Text style={styles.secondaryText}>Back to dashboard</Text>
      </Pressable>

      {/* full-size blueprint viewer */}
      <Modal visible={!!zoomUrl} transparent animationType="fade" onRequestClose={() => setZoomUrl(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setZoomUrl(null)}>
          <View style={styles.modalCard}>
            {zoomUrl && <Image source={{ uri: zoomUrl }} style={styles.modalImage} resizeMode="contain" />}
          </View>
          <Text style={styles.modalHint}>Tap anywhere to close</Text>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}

const P = "#5B4FE5";
const GREEN = "#2a9d5c";
const AMBER = "#E6A700";
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#fff" },
  content: { padding: 20, paddingBottom: 60 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  h1: { fontSize: 22, fontWeight: "800", textAlign: "center" },
  sub: { fontSize: 14, color: "#666", marginTop: 2, textAlign: "center" },
  summary: { fontSize: 13, color: P, fontWeight: "600", marginTop: 10 },
  loading: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 16 },
  dim: { color: "#777", fontSize: 13 },
  err: { color: "#c0392b", marginTop: 10 },

  modelWrapper: { height: 300, width: "100%", marginTop: 8, backgroundColor: "#fff" },

  card: { borderWidth: 1, borderColor: "#e6e6e6", borderRadius: 16, marginTop: 12, overflow: "hidden", backgroundColor: "#fff" },
  cardOff: { opacity: 0.55 },
  cardHead: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16 },
  headIcon: { width: 22, alignItems: "center" },
  area: { fontSize: 16, fontWeight: "800", color: "#1a1a1a" },
  tag: { fontSize: 12, fontWeight: "700", marginTop: 2 },
  tagOk: { color: GREEN },
  tagWarn: { color: AMBER },

  cardBody: { paddingHorizontal: 16, paddingBottom: 16, backgroundColor: "#f7f7fb" },
  reason: { fontSize: 13, color: "#666", lineHeight: 19, marginBottom: 10 },

  cand: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1.5, borderColor: "#eaeaea", borderRadius: 12, padding: 12, marginTop: 8, backgroundColor: "#fff" },
  candOn: { borderColor: P, backgroundColor: "#f3f2fd" },
  thumbWrap: { width: 54, height: 54, borderRadius: 8, backgroundColor: "#fff", borderWidth: 1, borderColor: "#ececec", alignItems: "center", justifyContent: "center", overflow: "hidden" },
  thumb: { width: 50, height: 50 },
  candName: { fontSize: 14, fontWeight: "700", color: "#1a1a1a" },
  oemLabel: { fontSize: 11, color: "#9a9a9a", marginTop: 2 },
  oemNum: { color: "#666" },
  priceRow: { marginTop: 3 },
  trustLine: { fontSize: 12, color: GREEN, fontWeight: "600" },
  matchReason: { fontSize: 12, color: P, fontWeight: "700", marginTop: 4 },
  noneNote: { fontSize: 12, color: "#8a8a8a", marginTop: 10, fontStyle: "italic" },

  box: { width: 24, height: 24, borderWidth: 1.5, borderColor: "#c4c4c4", borderRadius: 6, alignItems: "center", justifyContent: "center" },
  boxOn: { backgroundColor: P, borderColor: P },

  primary: { backgroundColor: P, borderRadius: 12, padding: 16, alignItems: "center", marginTop: 20 },
  primaryDisabled: { backgroundColor: "#c7c4f5" },
  primaryText: { color: "#fff", fontWeight: "800", fontSize: 15 },
  secondary: { padding: 14, alignItems: "center", marginTop: 8 },
  secondaryText: { color: P, fontWeight: "600" },

  modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.75)", alignItems: "center", justifyContent: "center", padding: 20 },
  modalCard: { width: "100%", aspectRatio: 1, backgroundColor: "#fff", borderRadius: 16, padding: 16 },
  modalImage: { width: "100%", height: "100%" },
  modalHint: { color: "#fff", fontSize: 13, marginTop: 16, opacity: 0.8 },
});
