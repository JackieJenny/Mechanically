// app/supplier-select.tsx — choose a supplier per confirmed part.
//
// Sits between diagnosis-flow (pick parts) and invoice (confirm order). Answers
// the brief's "who guides the choice when suppliers differ on price vs shipping?"
// — each part shows its supplier options (price / stock / ETA), the mechanic
// picks one per part, then continues to the invoice. Each option also carries a
// real deep-link to that part on a supplier site (opens in the browser).
import { useEffect, useState } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet, ActivityIndicator, Linking } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/hooks/useAuth";
import { BACKEND } from "@/config/api";

type Option = {
  supplierId: string; supplier: string; genuine: boolean;
  estPrice: number; etaDays: number; inStock: boolean; stockLabel: string;
  orderUrl: string | null; realOem: string | null;
};
type Line = { area: string; partId: string; displayName: string; oemNumber: string; options: Option[] };

export default function SupplierSelectScreen() {
  const { initializing, isLoggedIn } = useAuth();
  const params = useLocalSearchParams<{ slug?: string; plate?: string; transcript?: string; carId?: string; lines?: string }>();
  const slug = params.slug || "hyundai-iload-ezu765";
  const plate = params.plate || "";
  const transcript = params.transcript || "left";
  const carId = params.carId;
  const inLines = params.lines ? JSON.parse(params.lines) : [];

  const [lines, setLines] = useState<Line[]>([]);
  const [pick, setPick] = useState<Record<string, string>>({});  // area -> supplierId
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState("");

  useEffect(() => { if (!initializing && !isLoggedIn) router.replace("/login"); }, [initializing, isLoggedIn]);
  useEffect(() => { load(); }, []);

  async function load() {
    setErr(""); setBusy(true);
    try {
      const res = await fetch(`${BACKEND}/supplier-options`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, transcript, lines: inLines }),
      });
      const data = await res.json();
      const ls: Line[] = data.lines || [];
      setLines(ls);
      // default pick: first option (already sorted cheapest-in-stock first)
      const def: Record<string, string> = {};
      ls.forEach((l) => { if (l.options[0]) def[l.area] = l.options[0].supplierId; });
      setPick(def);
    } catch (e: any) {
      setErr("Couldn't load suppliers: " + (e?.message || e));
    } finally { setBusy(false); }
  }

  function toInvoice() {
    const outLines = lines.map((l) => ({ area: l.area, partId: l.partId, supplierId: pick[l.area] }));
    router.push({
      pathname: "/invoice",
      params: { slug, plate, transcript, carId, lines: JSON.stringify(outLines) },
    });
  }

  async function openSupplier(url: string | null) {
    if (!url) return;
    try { await Linking.openURL(url); } catch { /* ignore — demo browser hiccup */ }
  }

  if (initializing || busy) return <View style={styles.center}><ActivityIndicator color={P} /><Text style={styles.dim}>Finding suppliers…</Text></View>;
  if (!isLoggedIn) return null;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.h1}>Choose suppliers</Text>
      <Text style={styles.sub}>Pick where each part comes from. Prices are estimates; tap a supplier to view the live listing.</Text>
      {err ? <Text style={styles.err}>{err}</Text> : null}

      {lines.map((l) => (
        <View key={l.area} style={styles.card}>
          <Text style={styles.area}>{l.area}</Text>
          <Text style={styles.partName}>{l.displayName}</Text>
          <Text style={styles.oem}>OEM ref: {l.oemNumber}</Text>

          {l.options.map((o) => {
            const on = pick[l.area] === o.supplierId;
            return (
              <Pressable key={o.supplierId} onPress={() => setPick((p) => ({ ...p, [l.area]: o.supplierId }))}
                style={[styles.opt, on && styles.optOn]}>
                <View style={[styles.radio, on && styles.radioOn]}>{on && <View style={styles.radioDot} />}</View>
                <View style={{ flex: 1 }}>
                  <View style={styles.optTop}>
                    <Text style={styles.supplier}>{o.supplier}</Text>
                    {o.genuine
                      ? <Text style={styles.genuine}>Genuine OEM</Text>
                      : <Text style={styles.aftermarket}>Aftermarket</Text>}
                  </View>
                  <Text style={styles.meta}>
                    <Text style={[styles.stock, o.inStock ? styles.inStock : styles.lowStock]}>{o.stockLabel}</Text>
                    {"  ·  "}~{o.etaDays} day{o.etaDays === 1 ? "" : "s"}
                  </Text>
                  {o.orderUrl ? (
                    <Pressable onPress={() => openSupplier(o.orderUrl)} hitSlop={6} style={styles.linkRow}>
                      <Ionicons name="open-outline" size={13} color={P} />
                      <Text style={styles.link}>View live listing</Text>
                    </Pressable>
                  ) : null}
                </View>
                <Text style={styles.price}>${o.estPrice.toFixed(0)}</Text>
              </Pressable>
            );
          })}
        </View>
      ))}

      <Pressable style={[styles.primary, lines.length === 0 && styles.primaryDim]} onPress={toInvoice} disabled={lines.length === 0}>
        <Text style={styles.primaryText}>Review order</Text>
      </Pressable>
      <Pressable style={styles.secondary} onPress={() => router.back()}>
        <Text style={styles.secondaryText}>Back</Text>
      </Pressable>
    </ScrollView>
  );
}

const P = "#5B4FE5";
const GREEN = "#2a9d5c";
const AMBER = "#b8860b";
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#fff" },
  content: { padding: 22, paddingBottom: 60 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
  dim: { color: "#777", fontSize: 13 },
  h1: { fontSize: 24, fontWeight: "800" },
  sub: { fontSize: 14, color: "#666", marginTop: 4, lineHeight: 20 },
  err: { color: "#c0392b", marginTop: 10 },

  card: { borderWidth: 1, borderColor: "#e6e6e6", borderRadius: 16, padding: 16, marginTop: 16 },
  area: { fontSize: 12, color: "#999", fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5 },
  partName: { fontSize: 17, fontWeight: "800", marginTop: 2 },
  oem: { fontSize: 12, color: "#888", marginTop: 2, marginBottom: 6 },

  opt: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1.5, borderColor: "#ececec", borderRadius: 12, padding: 12, marginTop: 8 },
  optOn: { borderColor: P, backgroundColor: "#f3f2fd" },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: "#c4c4c4", alignItems: "center", justifyContent: "center" },
  radioOn: { borderColor: P },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: P },
  optTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  supplier: { fontSize: 15, fontWeight: "700" },
  genuine: { fontSize: 10, color: GREEN, fontWeight: "800", textTransform: "uppercase" },
  aftermarket: { fontSize: 10, color: AMBER, fontWeight: "800", textTransform: "uppercase" },
  meta: { fontSize: 13, color: "#666", marginTop: 3 },
  stock: { fontWeight: "700" },
  inStock: { color: GREEN },
  lowStock: { color: AMBER },
  linkRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 6 },
  link: { fontSize: 12.5, color: P, fontWeight: "700" },
  price: { fontSize: 16, fontWeight: "800", marginLeft: 8 },

  primary: { backgroundColor: P, borderRadius: 12, padding: 16, alignItems: "center", marginTop: 24 },
  primaryDim: { backgroundColor: "#a9a4ea" },
  primaryText: { color: "#fff", fontWeight: "800", fontSize: 16 },
  secondary: { padding: 14, alignItems: "center", marginTop: 8 },
  secondaryText: { color: P, fontWeight: "600" },
});
