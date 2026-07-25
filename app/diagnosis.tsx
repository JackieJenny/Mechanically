// app/diagnosis.tsx — expo-router screen. Navigate here with router.push("/diagnosis").
// Self-contained: car pick -> analysing -> diagnosis result.
import React, { useState, useEffect } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, Image,
  ActivityIndicator, StyleSheet, Dimensions,
} from "react-native";

// ---- SET THIS: your laptop's IP on the hotspot network (run `ipconfig`) ----
const HOST = "172.20.10.4"; // <-- change me
const BACKEND = `http://${HOST}:8000`;
const DATASET = `http://${HOST}:8420`;

type Hotspot = { diagram_id: string; x1: number; y1: number; x2: number; y2: number; code: string };
type Candidate = {
  partId: string; partName: string; confidence: string; diagramId: string; diagramName: string;
  displayName: string | null; oemNumber: string | null; isOrderable: boolean;
  hotspot: Hotspot | null; diagramImageUrl: string; flags: string[]; matchReason?: string | null;
};
type DamagedPart = {
  area: string; damageReason: string; severity: string; action: string;
  candidates: Candidate[]; needsReview: boolean; reviewReasons: string[]; suggestedPartId?: string | null;
};
type Vehicle = { slug: string; make: string; model: string; year: number };
type Contract = {
  vehicle: Vehicle; summary: string; damagedParts: DamagedPart[];
  transcript: string | null; suggestedRanking: Record<string, string> | null;
};
type VehicleSummary = Vehicle & { has_prediction: boolean };
type Phase = "pick" | "capturing" | "result";

const C = {
  bg: "#0F1419", panel: "#1A2129", line: "#2A3542", text: "#E6EDF3",
  dim: "#8B98A5", good: "#3FB950", warn: "#E3A008", accent: "#4C8DFF", chip: "#22303C",
};

export default function Diagnosis() {
  const [cars, setCars] = useState<VehicleSummary[]>([]);
  const [data, setData] = useState<Contract | null>(null);
  const [phase, setPhase] = useState<Phase>("pick");
  const [err, setErr] = useState<string>("");

  useEffect(() => {
    fetch(`${BACKEND}/vehicles`)
      .then((r) => r.json())
      .then(setCars)
      .catch((e) => { setErr(String(e?.message || e)); setCars([]); });
  }, []);

  const analyze = (chosen: string) => {
    setPhase("capturing");
    setTimeout(async () => {
      try {
        const r = await fetch(`${BACKEND}/analyze`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slug: chosen }),
        });
        setData(await r.json());
        setPhase("result");
      } catch {
        setPhase("pick");
      }
    }, 1600);
  };

  if (phase === "pick") {
    return (
      <ScrollView style={s.screen} contentContainerStyle={s.pickWrap}>
        <Text style={s.kicker}>PARTLY</Text>
        <Text style={s.h1}>Which vehicle is in the bay?</Text>
        <Text style={s.sub}>Capture the damage. We'll find the parts.</Text>
        {cars.map((c) => (
          <TouchableOpacity key={c.slug} style={s.carRow} onPress={() => analyze(c.slug)}>
            <View>
              <Text style={s.carName}>{c.make?.toUpperCase()} {c.model}</Text>
              <Text style={s.carYear}>{c.year}</Text>
            </View>
            <Text style={s.arrow}>→</Text>
          </TouchableOpacity>
        ))}
        {cars.length === 0 && (
          <View>
            <Text style={s.empty}>No connection to backend.</Text>
            <Text style={s.empty}>URL: {BACKEND}/vehicles</Text>
            <Text style={s.empty}>Error: {err || "(no error yet — still loading?)"}</Text>
          </View>
        )}
      </ScrollView>
    );
  }

  if (phase === "capturing") {
    return (
      <View style={[s.screen, s.center]}>
        <ActivityIndicator size="large" color={C.accent} />
        <Text style={s.capTxt}>Analysing damage…</Text>
        <Text style={s.capSub}>Reading the footage and matching parts</Text>
      </View>
    );
  }

  return <Result data={data} onReset={() => { setPhase("pick"); setData(null); }} />;
}

function Result({ data, onReset }: { data: Contract | null; onReset: () => void }) {
  if (!data) return null;
  return (
    <ScrollView style={s.screen} contentContainerStyle={{ paddingBottom: 40 }}>
      <View style={s.head}>
        <Text style={s.kicker}>DIAGNOSIS</Text>
        <Text style={s.h1}>{data.vehicle.make?.toUpperCase()} {data.vehicle.model}</Text>
        <Text style={s.summary}>{data.summary}</Text>
      </View>
      {data.damagedParts.map((p, i) => <PartCard key={i} part={p} />)}
      <TouchableOpacity style={s.reset} onPress={onReset}>
        <Text style={s.resetTxt}>New capture</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

function PartCard({ part }: { part: DamagedPart }) {
  const orderable = part.candidates.filter((c) => c.isOrderable);
  const initial = orderable.findIndex((c) => c.partId === part.suggestedPartId);
  const [picked, setPicked] = useState<number>(initial === -1 ? 0 : initial);
  const [open, setOpen] = useState(false);
  const chosen = orderable[picked];

  return (
    <View style={s.card}>
      <View style={s.cardTop}>
        <Text style={s.area}>{part.area}</Text>
        {part.needsReview
          ? <View style={s.badgeWarn}><Text style={s.badgeWarnTxt}>Check this</Text></View>
          : <View style={s.badgeGood}><Text style={s.badgeGoodTxt}>Confident</Text></View>}
      </View>
      <Text style={s.reason}>{part.damageReason}</Text>

      {chosen && <DiagramView candidate={chosen} />}

      {chosen ? (
        <TouchableOpacity style={s.picker} onPress={() => orderable.length > 1 && setOpen(!open)}>
          <View style={{ flex: 1 }}>
            <Text style={s.pickName}>{chosen.displayName}</Text>
            <Text style={s.pickOem}>{chosen.oemNumber}</Text>
            {chosen.matchReason && (
              <View style={s.matchTag}><Text style={s.matchTagTxt}>{chosen.matchReason}</Text></View>
            )}
          </View>
          {orderable.length > 1 && <Text style={s.caret}>{open ? "▲" : "▼"}</Text>}
        </TouchableOpacity>
      ) : (
        <View style={s.noPart}><Text style={s.noPartTxt}>No orderable part found — pick manually</Text></View>
      )}

      {open && orderable.map((c, idx) => (
        idx !== picked ? (
          <TouchableOpacity key={c.partId} style={s.option} onPress={() => { setPicked(idx); setOpen(false); }}>
            <Text style={s.optName}>{c.displayName}</Text>
            <Text style={s.optMeta}>{c.confidence} confidence · {c.oemNumber}</Text>
            {c.matchReason && <Text style={s.optMatch}>{c.matchReason}</Text>}
          </TouchableOpacity>
        ) : null
      ))}
    </View>
  );
}

function DiagramView({ candidate }: { candidate: Candidate }) {
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const path = candidate.diagramImageUrl.replace(/^https?:\/\/[^/]+/, "");
  const url = `${DATASET}${path}`;
  const boxW = Dimensions.get("window").width - 64;

  useEffect(() => {
    Image.getSize(url, (w, h) => setDims({ w, h }), () => setDims(null));
  }, [url]);

  const hs = candidate.hotspot;
  let overlay: any = null;
  if (dims && hs) {
    const scale = boxW / dims.w;
    overlay = {
      position: "absolute",
      left: hs.x1 * scale, top: hs.y1 * scale,
      width: (hs.x2 - hs.x1) * scale, height: (hs.y2 - hs.y1) * scale,
    };
  }
  const h = dims ? boxW * (dims.h / dims.w) : 200;

  return (
    <View>
      <View style={[s.diagramWrap, { height: h }]}>
        <Image source={{ uri: url }} style={{ width: boxW, height: h }} resizeMode="contain" />
        {overlay && <View style={[s.hotspot, overlay]} />}
      </View>
      {dims && hs && (
        <Text style={{ color: "#8B98A5", fontSize: 10, marginTop: 4 }}>
          img {dims.w}x{dims.h} · box {boxW.toFixed(0)} · hs {hs.x1},{hs.y1}→{hs.x2},{hs.y2}
        </Text>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  center: { justifyContent: "center", alignItems: "center" },
  pickWrap: { padding: 24, paddingTop: 72 },
  kicker: { color: C.accent, fontSize: 12, letterSpacing: 2, fontWeight: "700" },
  h1: { color: C.text, fontSize: 26, fontWeight: "700", marginTop: 8 },
  sub: { color: C.dim, fontSize: 15, marginTop: 6, marginBottom: 28 },
  carRow: {
    backgroundColor: C.panel, borderRadius: 14, padding: 18, marginBottom: 12,
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    borderWidth: 1, borderColor: C.line,
  },
  carName: { color: C.text, fontSize: 17, fontWeight: "600" },
  carYear: { color: C.dim, fontSize: 13, marginTop: 2 },
  arrow: { color: C.accent, fontSize: 20 },
  empty: { color: C.warn, fontSize: 14, marginTop: 20, lineHeight: 20 },
  capTxt: { color: C.text, fontSize: 18, fontWeight: "600", marginTop: 20 },
  capSub: { color: C.dim, fontSize: 14, marginTop: 6 },
  head: { padding: 24, paddingTop: 64 },
  summary: { color: C.dim, fontSize: 14, lineHeight: 21, marginTop: 12 },
  card: {
    backgroundColor: C.panel, marginHorizontal: 16, marginTop: 14, borderRadius: 16,
    padding: 18, borderWidth: 1, borderColor: C.line,
  },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  area: { color: C.text, fontSize: 18, fontWeight: "700" },
  reason: { color: C.dim, fontSize: 13, lineHeight: 19, marginTop: 6 },
  badgeGood: { backgroundColor: "#12331C", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  badgeGoodTxt: { color: C.good, fontSize: 11, fontWeight: "700" },
  badgeWarn: { backgroundColor: "#33280A", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  badgeWarnTxt: { color: C.warn, fontSize: 11, fontWeight: "700" },
  diagramWrap: {
    backgroundColor: "#fff", borderRadius: 12, marginTop: 14, overflow: "hidden",
    alignItems: "center", justifyContent: "center",
  },
  hotspot: { borderWidth: 2.5, borderColor: C.accent, backgroundColor: "rgba(76,141,255,0.18)", borderRadius: 3 },
  picker: {
    flexDirection: "row", alignItems: "center", backgroundColor: C.chip,
    borderRadius: 12, padding: 14, marginTop: 14, borderWidth: 1, borderColor: C.line,
  },
  pickName: { color: C.text, fontSize: 15, fontWeight: "600" },
  pickOem: { color: C.dim, fontSize: 12, marginTop: 3, fontFamily: "monospace" },
  matchTag: { alignSelf: "flex-start", backgroundColor: "#12283F", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12, marginTop: 8 },
  matchTagTxt: { color: C.accent, fontSize: 11, fontWeight: "600" },
  caret: { color: C.accent, fontSize: 12, marginLeft: 10 },
  option: {
    backgroundColor: C.chip, borderRadius: 10, padding: 13, marginTop: 8,
    borderWidth: 1, borderColor: C.line, opacity: 0.85,
  },
  optName: { color: C.text, fontSize: 14, fontWeight: "500" },
  optMeta: { color: C.dim, fontSize: 12, marginTop: 3 },
  optMatch: { color: C.accent, fontSize: 11, marginTop: 3, fontWeight: "600" },
  noPart: { backgroundColor: "#33280A", borderRadius: 12, padding: 14, marginTop: 14 },
  noPartTxt: { color: C.warn, fontSize: 13, fontWeight: "500" },
  reset: {
    marginHorizontal: 16, marginTop: 24, padding: 16, borderRadius: 12,
    borderWidth: 1, borderColor: C.line, alignItems: "center",
  },
  resetTxt: { color: C.accent, fontSize: 15, fontWeight: "600" },
});
