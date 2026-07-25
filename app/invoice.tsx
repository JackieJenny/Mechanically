// app/invoice.tsx — the order/invoice page (its own screen; diagnosis sends here).
//
// Receives the confirmed part lines from diagnosis via route params, reads the
// logged-in account (displayName/email) for the workshop header, and calls
// /create-order. Renders a proper invoice: workshop "from", vehicle + plate,
// confirmed OEM parts with ESTIMATED price ranges + live-availability, and the
// single order action (no second confirm — diagnosis already confirmed parts).
//
// Honesty: prices are estimates (ranges), availability is a live-lookup state.
// Workshop details use the real account; onboarding's extra fields aren't saved
// yet, so we show what we have and leave the rest as light placeholders.
import { useEffect, useState } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet, ActivityIndicator } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useAuth } from "@/hooks/useAuth";
import { BACKEND } from "@/config/api";
import { getWorkshopProfile, WorkshopProfile } from "@/services/workshop.service";

export default function InvoiceScreen() {
  const { user, initializing, isLoggedIn } = useAuth();
  const params = useLocalSearchParams<{ slug?: string; plate?: string; transcript?: string; lines?: string }>();
  const slug = params.slug || "hyundai-iload-ezu765";
  const plate = params.plate || "";
  const transcript = params.transcript || "left";
  const lines = params.lines ? JSON.parse(params.lines) : [];

  const [order, setOrder] = useState<any>(null);
  const [profile, setProfile] = useState<WorkshopProfile | null>(null);
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState("");
  const [placed, setPlaced] = useState(false);

  useEffect(() => { if (!initializing && !isLoggedIn) router.replace("/login"); }, [initializing, isLoggedIn]);
  useEffect(() => { if (!initializing) buildInvoice(); }, [initializing]);

  // workshop name falls back to the account if onboarding profile isn't saved
  const workshopName = profile?.businessName || user?.displayName || user?.email?.split("@")[0] || "Your workshop";

  async function buildInvoice() {
    setErr(""); setBusy(true);
    try {
      // load saved workshop details (business name, GST, phone, address)
      const wp = await getWorkshopProfile().catch(() => null);
      setProfile(wp);

      const res = await fetch(`${BACKEND}/create-order`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug, transcript, plate, lines,
          business: {
            name: wp?.businessName || user?.displayName || user?.email?.split("@")[0],
            email: user?.email,
            gstNumber: wp?.gstNumber,
            phone: wp?.phoneNumber,
            address: wp?.address,
          },
        }),
      });
      setOrder(await res.json());
    } catch (e: any) {
      setErr("Couldn't build the invoice: " + (e?.message || e));
    } finally { setBusy(false); }
  }

  const est = (lo: number, hi: number) => `$${Number(lo).toFixed(0)}–${Number(hi).toFixed(0)}`;

  if (initializing) return <View style={styles.center}><ActivityIndicator color="#5B4FE5" /></View>;
  if (!isLoggedIn) return null;

  if (busy) return (
    <View style={styles.center}><ActivityIndicator color="#5B4FE5" /><Text style={styles.dim}>Preparing invoice…</Text></View>
  );

  if (err) return (
    <View style={styles.center}>
      <Text style={styles.err}>{err}</Text>
      <Pressable style={styles.secondary} onPress={buildInvoice}><Text style={styles.secondaryText}>Retry</Text></Pressable>
    </View>
  );

  const v = order?.vehicle || {};
  const items = order?.items || [];

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* header */}
      <Text style={styles.h1}>Parts order</Text>
      <View style={styles.metaBlock}>
        <Text style={styles.metaLabel}>From</Text>
        <Text style={styles.metaStrong}>{workshopName}</Text>
        {profile?.address ? <Text style={styles.meta}>{profile.address}</Text> : null}
        {profile?.phoneNumber ? <Text style={styles.meta}>{profile.phoneNumber}</Text> : null}
        {user?.email ? <Text style={styles.meta}>{user.email}</Text> : null}
        {profile?.gstNumber ? <Text style={styles.meta}>GST {profile.gstNumber}</Text> : null}
      </View>
      <View style={styles.metaBlock}>
        <Text style={styles.metaLabel}>Vehicle</Text>
        <Text style={styles.metaStrong}>{v.make} {v.model} {v.year}</Text>
        <Text style={styles.meta}>Plate {order?.plate || "—"}</Text>
      </View>

      {/* line items */}
      <Text style={styles.sectionLabel}>Parts ({items.length})</Text>
      {items.length === 0 && <Text style={styles.dim}>No parts on this order.</Text>}
      {items.map((i: any, idx: number) => (
        <View key={idx} style={styles.line}>
          <View style={{ flex: 1 }}>
            <Text style={styles.partName}>{i.displayName}</Text>
            <Text style={styles.oemLabel}>Genuine OEM · ref <Text style={styles.oemNum}>{i.oemNumber}</Text></Text>
            {/* availability as a live-lookup state */}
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

      {/* totals */}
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

      {/* single action — no second confirm; diagnosis already confirmed parts */}
      {!placed ? (
        <Pressable style={styles.primary} onPress={() => setPlaced(true)}>
          <Text style={styles.primaryText}>Place order</Text>
        </Pressable>
      ) : (
        <View style={styles.placedBox}>
          <Text style={styles.placedText}>✓ Order placed — {workshopName}</Text>
          <Text style={styles.dim}>Suppliers will confirm final pricing & availability.</Text>
        </View>
      )}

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
  h1: { fontSize: 24, fontWeight: "800" },
  dim: { color: "#777", fontSize: 13 },
  err: { color: "#c0392b", fontSize: 14, textAlign: "center" },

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
  primaryText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  placedBox: { backgroundColor: "#e9f7ef", borderRadius: 10, padding: 16, alignItems: "center", marginTop: 22, gap: 4 },
  placedText: { color: "#1c7a44", fontWeight: "700", fontSize: 15 },
  secondary: { padding: 14, alignItems: "center", marginTop: 16 },
  secondaryText: { color: P, fontWeight: "600" },
});
