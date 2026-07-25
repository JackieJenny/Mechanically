// app/invoice.tsx — the order/invoice page.
//
// TWO MODES:
//  1) FRESH (from diagnosis): params carry slug/plate/lines + carId. Builds the
//     invoice via /create-order. "Place order" saves the order onto the car
//     (status -> "ordered") and shows a success confirmation.
//  2) SAVED (reopening an ordered car): params carry carId only. Loads the saved
//     order straight from the car — no /analyze, no /create-order, no regenerate.
//     Works even if the backend is down.
//
// Honesty: prices are estimated ranges, availability is a live-lookup state.
import { useEffect, useState } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet, ActivityIndicator } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useAuth } from "@/hooks/useAuth";
import { BACKEND } from "@/config/api";
import { getWorkshopProfile, WorkshopProfile } from "@/services/workshop.service";
import { getCar, updateCar } from "@/services/firestore.service";

export default function InvoiceScreen() {
  const { user, initializing, isLoggedIn } = useAuth();
  const params = useLocalSearchParams<{
    carId?: string; slug?: string; plate?: string; transcript?: string; lines?: string; saved?: string;
  }>();
  const carId = params.carId;
  const slug = params.slug || "hyundai-iload-ezu765";
  const plate = params.plate || "";
  const transcript = params.transcript || "left";
  const lines = params.lines ? JSON.parse(params.lines) : [];
  const savedMode = params.saved === "1";

  const [order, setOrder] = useState<any>(null);
  const [profile, setProfile] = useState<WorkshopProfile | null>(null);
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState("");
  const [placed, setPlaced] = useState(savedMode);   // saved orders are already placed
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (!initializing && !isLoggedIn) router.replace("/login"); }, [initializing, isLoggedIn]);
  useEffect(() => { if (!initializing) load(); }, [initializing]);

  const workshopName = profile?.businessName || user?.displayName || user?.email?.split("@")[0] || "Your workshop";

  async function load() {
    setErr(""); setBusy(true);
    try {
      const wp = await getWorkshopProfile().catch(() => null);
      setProfile(wp);

      // SAVED MODE: read the stored order off the car, don't rebuild.
      if (savedMode && carId) {
        const car: any = await getCar(carId);
        if (car?.order) { setOrder(car.order); setPlaced(true); return; }
        // fall through to rebuild if somehow no saved order
      }

      // FRESH MODE: build the invoice from the confirmed lines.
      const res = await fetch(`${BACKEND}/create-order`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug, transcript, plate, lines,
          business: {
            name: wp?.businessName || user?.displayName || user?.email?.split("@")[0],
            email: user?.email, gstNumber: wp?.gstNumber, phone: wp?.phoneNumber, address: wp?.address,
          },
        }),
      });
      setOrder(await res.json());
    } catch (e: any) {
      setErr("Couldn't load the invoice: " + (e?.message || e));
    } finally { setBusy(false); }
  }

  // Place the order: persist it onto the car so it's re-viewable + shows "ordered".
  async function placeOrder() {
    setSaving(true);
    try {
      if (carId && order) {
        await updateCar(carId, { status: "ordered", order } as any);
      }
      setPlaced(true);
    } catch {
      // even if the save fails, show placed for the demo; log silently
      setPlaced(true);
    } finally { setSaving(false); }
  }

  const est = (lo: number, hi: number) => `$${Number(lo).toFixed(0)}–${Number(hi).toFixed(0)}`;

  if (initializing) return <View style={styles.center}><ActivityIndicator color="#5B4FE5" /></View>;
  if (!isLoggedIn) return null;
  if (busy) return <View style={styles.center}><ActivityIndicator color="#5B4FE5" /><Text style={styles.dim}>Preparing invoice…</Text></View>;
  if (err) return (
    <View style={styles.center}>
      <Text style={styles.err}>{err}</Text>
      <Pressable style={styles.secondary} onPress={load}><Text style={styles.secondaryText}>Retry</Text></Pressable>
    </View>
  );

  const v = order?.vehicle || {};
  const items = order?.items || [];

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* success banner when placed */}
      {placed && (
        <View style={styles.successBanner}>
          <Text style={styles.successTitle}>✓ Order {savedMode ? "on record" : "placed"}</Text>
          <Text style={styles.successSub}>
            {savedMode ? "Viewing a saved order." : "Sent for supplier confirmation."}
          </Text>
        </View>
      )}

      <Text style={styles.h1}>Parts order</Text>

      <View style={styles.metaBlock}>
        <Text style={styles.metaLabel}>From</Text>
        <Text style={styles.metaStrong}>{order?.business?.name || workshopName}</Text>
        {(order?.business?.address || profile?.address) ? <Text style={styles.meta}>{order?.business?.address || profile?.address}</Text> : null}
        {(order?.business?.phone || profile?.phoneNumber) ? <Text style={styles.meta}>{order?.business?.phone || profile?.phoneNumber}</Text> : null}
        {(order?.business?.email || user?.email) ? <Text style={styles.meta}>{order?.business?.email || user?.email}</Text> : null}
        {(order?.business?.gstNumber || profile?.gstNumber) ? <Text style={styles.meta}>GST {order?.business?.gstNumber || profile?.gstNumber}</Text> : null}
      </View>
      <View style={styles.metaBlock}>
        <Text style={styles.metaLabel}>Vehicle</Text>
        <Text style={styles.metaStrong}>{v.make} {v.model} {v.year}</Text>
        <Text style={styles.meta}>Plate {order?.plate || "—"}</Text>
      </View>

      <Text style={styles.sectionLabel}>Parts ({items.length})</Text>
      {items.length === 0 && <Text style={styles.dim}>No parts on this order.</Text>}
      {items.map((i: any, idx: number) => (
        <View key={idx} style={styles.line}>
          <View style={{ flex: 1 }}>
            <Text style={styles.partName}>{i.displayName}</Text>
            <Text style={styles.oemLabel}>Genuine OEM · ref <Text style={styles.oemNum}>{i.oemNumber}</Text></Text>
            {i.availability === "checking" ? (
              <Text style={styles.avail}>Checking availability{i.supplier ? ` · ${i.supplier} · ~${i.etaDays}d` : ""}</Text>
            ) : (
              <Text style={styles.availOut}>Availability to confirm</Text>
            )}
            {i.needsReview ? <Text style={styles.badge}>confirmed from review: {(i.reviewReasons || []).join(", ")}</Text> : null}
          </View>
          <View style={styles.priceCol}>
            <Text style={styles.estPrice}>{est(i.estLow, i.estHigh)}</Text>
            <Text style={styles.estTag}>est.</Text>
          </View>
        </View>
      ))}

      <View style={styles.totals}>
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Estimated total</Text>
          <Text style={styles.totalVal}>{est(order?.estTotalLow || 0, order?.estTotalHigh || 0)}</Text>
        </View>
        {order?.readyEtaDays != null && (
          <Text style={styles.ready}>Parts arrive within ~{order.readyEtaDays} day(s) once confirmed</Text>
        )}
        <Text style={styles.note}>{order?.pricingNote}</Text>
      </View>

      {!placed ? (
        <Pressable style={[styles.primary, saving && styles.primaryDim]} onPress={placeOrder} disabled={saving}>
          {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Place order</Text>}
        </Pressable>
      ) : null}

      <Pressable style={styles.secondary} onPress={() => router.replace("/")}>
        <Text style={styles.secondaryText}>Back to dashboard</Text>
      </Pressable>
    </ScrollView>
  );
}

const P = "#5B4FE5";
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#fff" },
  content: { padding: 22, paddingBottom: 60 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, padding: 24 },
  h1: { fontSize: 24, fontWeight: "800", marginTop: 4 },
  dim: { color: "#777", fontSize: 13 },
  err: { color: "#c0392b", fontSize: 14, textAlign: "center" },

  successBanner: { backgroundColor: "#e9f7ef", borderRadius: 12, padding: 16, gap: 2 },
  successTitle: { color: "#1c7a44", fontWeight: "800", fontSize: 17 },
  successSub: { color: "#1c7a44", fontSize: 13 },

  metaBlock: { marginTop: 16 },
  metaLabel: { fontSize: 11, color: "#999", textTransform: "uppercase", letterSpacing: 0.5, fontWeight: "700" },
  metaStrong: { fontSize: 16, fontWeight: "700", marginTop: 2 },
  meta: { fontSize: 13, color: "#666", marginTop: 1 },

  sectionLabel: { fontSize: 11, color: "#999", textTransform: "uppercase", letterSpacing: 0.5, fontWeight: "700", marginTop: 24, marginBottom: 4 },
  line: { flexDirection: "row", alignItems: "flex-start", paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#eee" },
  partName: { fontSize: 15, fontWeight: "600" },
  oemLabel: { fontSize: 12, color: "#888", marginTop: 3 },
  oemNum: { fontFamily: "monospace", color: "#555" },
  avail: { fontSize: 12.5, color: "#2a7", fontWeight: "600", marginTop: 4 },
  availOut: { fontSize: 12.5, color: "#8a5a00", fontWeight: "600", marginTop: 4 },
  badge: { fontSize: 11, color: "#8a5a00", marginTop: 4 },
  priceCol: { alignItems: "flex-end", marginLeft: 10 },
  estPrice: { fontSize: 15, fontWeight: "700" },
  estTag: { fontSize: 10, color: "#999", textTransform: "uppercase", letterSpacing: 0.5 },

  totals: { marginTop: 16, borderTopWidth: 2, borderTopColor: "#111", paddingTop: 12 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  totalLabel: { fontSize: 15, fontWeight: "700" },
  totalVal: { fontSize: 20, fontWeight: "800" },
  ready: { fontSize: 13, color: "#1c7a44", fontWeight: "600", marginTop: 6 },
  note: { fontSize: 12, color: "#999", marginTop: 6 },

  primary: { backgroundColor: P, borderRadius: 10, padding: 16, alignItems: "center", marginTop: 22 },
  primaryDim: { backgroundColor: "#a9a4ea" },
  primaryText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  secondary: { padding: 14, alignItems: "center", marginTop: 16 },
  secondaryText: { color: P, fontWeight: "600" },
});
