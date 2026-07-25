// app/invoice-test.tsx — BASIC test screen: diagnosis dropdowns -> invoice.
// Proves the loop end to end on the phone: /analyze -> pick a candidate per
// area + toggle include -> /create-order -> render invoice. Deliberately plain;
// the team restyles. Route to it directly (e.g. router.push("/invoice-test"))
// or add a temporary button on the dashboard.
import { useState } from "react";
import {
  View, Text, ScrollView, Pressable, TextInput, StyleSheet, ActivityIndicator,
} from "react-native";

import { BACKEND } from "@/config/api";

type Candidate = {
  partId: string; partName?: string; displayName?: string; oemNumber?: string;
  isOrderable?: boolean; flags?: string[]; matchReason?: string | null;
};
type Area = {
  area: string; zone?: string | null; damageReason?: string;
  needsReview?: boolean; reviewReasons?: string[];
  suggestedPartId?: string | null; candidates: Candidate[];
};
type Contract = { vehicle?: any; damagedParts?: Area[] };
type Sel = { partId: string; include: boolean };

export default function InvoiceTestScreen() {
  const [slug, setSlug] = useState("hyundai-iload-ezu765");
  const [transcript, setTranscript] = useState("left");
  const [plate, setPlate] = useState("EZU765");
  const [contract, setContract] = useState<Contract | null>(null);
  const [sel, setSel] = useState<Record<string, Sel>>({});
  const [invoice, setInvoice] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function analyse() {
    setErr(""); setInvoice(null); setBusy(true);
    try {
      const res = await fetch(`${BACKEND}/analyze`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, transcript }),
      });
      const c: Contract = await res.json();
      setContract(c);
      // default selection per area: suggested -> first orderable -> first
      const next: Record<string, Sel> = {};
      (c.damagedParts || []).forEach((p) => {
        const def = p.suggestedPartId
          || (p.candidates.find((x) => x.isOrderable) || p.candidates[0] || {}).partId;
        next[p.area] = { partId: def as string, include: true };
      });
      setSel(next);
    } catch (e: any) {
      setErr("analyse failed: " + (e?.message || e));
    } finally { setBusy(false); }
  }

  async function createOrder() {
    setErr(""); setBusy(true);
    try {
      const lines = Object.entries(sel)
        .filter(([, v]) => v.include && v.partId)
        .map(([area, v]) => ({ area, partId: v.partId }));
      const res = await fetch(`${BACKEND}/create-order`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, transcript, plate, lines }),
      });
      setInvoice(await res.json());
    } catch (e: any) {
      setErr("create-order failed: " + (e?.message || e));
    } finally { setBusy(false); }
  }

  function pick(area: string, partId: string) {
    setSel((s) => ({ ...s, [area]: { ...s[area], partId } }));
  }
  function toggle(area: string) {
    setSel((s) => ({ ...s, [area]: { ...s[area], include: !s[area].include } }));
  }
  const money = (n: number) => "$" + Number(n || 0).toFixed(2);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.h1}>Diagnosis → invoice test</Text>

      <View style={styles.inputs}>
        <Field label="Slug" value={slug} onChange={setSlug} />
        <Field label="Transcript" value={transcript} onChange={setTranscript} />
        <Field label="Plate" value={plate} onChange={setPlate} />
      </View>

      <Pressable style={styles.btn} onPress={analyse} disabled={busy}>
        <Text style={styles.btnText}>Analyse</Text>
      </Pressable>

      {busy && <ActivityIndicator style={{ marginTop: 12 }} />}
      {err ? <Text style={styles.err}>{err}</Text> : null}

      {/* Diagnosis cards */}
      {contract?.damagedParts?.map((p) => {
        const chosen = sel[p.area];
        return (
          <View key={p.area} style={styles.card}>
            <View style={styles.rowBetween}>
              <View style={styles.rowWrap}>
                <Text style={styles.area}>{p.area}</Text>
                <Text style={styles.zone}>{p.zone || "no zone"}</Text>
                {p.needsReview && (
                  <Text style={styles.badge}>review: {(p.reviewReasons || []).join(", ")}</Text>
                )}
              </View>
              <Pressable onPress={() => toggle(p.area)} style={styles.tog}>
                <View style={[styles.box, chosen?.include && styles.boxOn]}>
                  {chosen?.include && <Text style={styles.tick}>✓</Text>}
                </View>
                <Text style={styles.muted}>include</Text>
              </Pressable>
            </View>
            {p.damageReason ? <Text style={styles.muted}>{p.damageReason}</Text> : null}

            {/* candidate "dropdown" as tappable rows */}
            <View style={styles.candBox}>
              {p.candidates.map((c) => {
                const on = chosen?.partId === c.partId;
                const tags = [
                  !c.isOrderable ? "not orderable" : null,
                  (c.flags || []).includes("low_confidence") ? "low conf" : null,
                  c.matchReason || null,
                ].filter(Boolean);
                return (
                  <Pressable key={c.partId} onPress={() => pick(p.area, c.partId)}
                    style={[styles.cand, on && styles.candOn]}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.candName}>{c.displayName || c.partName}</Text>
                      <Text style={styles.oem}>{c.oemNumber || "no OEM"}</Text>
                      {tags.length > 0 && <Text style={styles.tags}>{tags.join(" · ")}</Text>}
                    </View>
                    {on && <Text style={styles.tick}>✓</Text>}
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}

      {contract && (
        <Pressable style={styles.btn} onPress={createOrder} disabled={busy}>
          <Text style={styles.btnText}>Create order from selected parts</Text>
        </Pressable>
      )}

      {/* Invoice */}
      {invoice && (
        <View style={styles.invoice}>
          <Text style={styles.h2}>Order — {invoice.status}</Text>
          <Text style={styles.muted}>
            {invoice.vehicle?.make} {invoice.vehicle?.model} {invoice.vehicle?.year} · plate {invoice.plate || "—"}
          </Text>
          {(invoice.items || []).length === 0 && <Text style={styles.muted}>No parts selected.</Text>}
          {(invoice.items || []).map((i: any, idx: number) => (
            <View key={idx} style={styles.line}>
              <View style={{ flex: 1 }}>
                <Text style={styles.candName}>
                  {i.displayName}
                  {i.needsReview ? <Text style={styles.badge}>  {(i.reviewReasons || []).join(", ")}</Text> : null}
                </Text>
                <Text style={styles.oem}>{i.oemNumber}</Text>
                <Text style={styles.muted}>{i.supplier} · {i.inStock ? "in stock" : "backorder"} · {i.etaDays}d</Text>
              </View>
              <Text style={styles.price}>{money(i.unitPrice)}</Text>
            </View>
          ))}
          <View style={styles.totals}>
            <Text style={styles.muted}>Subtotal {money(invoice.subtotal)}</Text>
            <Text style={styles.muted}>GST {money(invoice.gst)}</Text>
            <Text style={styles.grand}>Total {money(invoice.total)}</Text>
            <Text style={styles.muted}>Ready in {invoice.readyEtaDays} day(s) · {invoice.orderableCount}/{invoice.totalCount} orderable</Text>
            <Text style={styles.muted}>{invoice.pricingNote}</Text>
          </View>
        </View>
      )}
    </ScrollView>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (s: string) => void }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput style={styles.input} value={value} onChangeText={onChange} autoCapitalize="none" autoCorrect={false} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#fff" },
  content: { padding: 20, paddingBottom: 60 },
  h1: { fontSize: 20, fontWeight: "700", marginBottom: 12 },
  h2: { fontSize: 16, fontWeight: "700", marginBottom: 4 },
  inputs: { gap: 8 },
  field: { flexDirection: "row", alignItems: "center", gap: 8 },
  fieldLabel: { width: 78, fontSize: 13, color: "#666" },
  input: { flex: 1, borderWidth: 1, borderColor: "#ccc", borderRadius: 6, padding: 8, fontSize: 14 },
  btn: { backgroundColor: "#111", borderRadius: 8, padding: 13, alignItems: "center", marginTop: 14 },
  btnText: { color: "#fff", fontWeight: "600" },
  err: { color: "#c0392b", marginTop: 10 },
  card: { borderWidth: 1, borderColor: "#e3e3e3", borderRadius: 10, padding: 14, marginTop: 12 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  rowWrap: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6, flex: 1 },
  area: { fontSize: 15, fontWeight: "600" },
  zone: { fontSize: 12, color: "#2a7", fontWeight: "600" },
  badge: { fontSize: 11, backgroundColor: "#fff3d6", color: "#8a5a00", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5, overflow: "hidden" },
  muted: { color: "#777", fontSize: 13 },
  tog: { flexDirection: "row", alignItems: "center", gap: 5 },
  box: { width: 20, height: 20, borderWidth: 1, borderColor: "#999", borderRadius: 4, alignItems: "center", justifyContent: "center" },
  boxOn: { backgroundColor: "#111", borderColor: "#111" },
  tick: { color: "#fff", fontSize: 13, fontWeight: "700" },
  candBox: { marginTop: 10, gap: 8 },
  cand: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: "#e3e3e3", borderRadius: 8, padding: 10 },
  candOn: { borderColor: "#111", backgroundColor: "#f5f5f5" },
  candName: { fontSize: 14, fontWeight: "500" },
  oem: { fontSize: 12, color: "#555", fontFamily: "monospace" },
  tags: { fontSize: 12, color: "#8a5a00", marginTop: 2 },
  invoice: { marginTop: 22, borderTopWidth: 1, borderTopColor: "#ddd", paddingTop: 14 },
  line: { flexDirection: "row", alignItems: "flex-start", paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: "#eee" },
  price: { fontSize: 14, fontWeight: "600", marginLeft: 8 },
  totals: { marginTop: 10, alignItems: "flex-end", gap: 2 },
  grand: { fontSize: 18, fontWeight: "700" },
});
