// // app/diagnosis-result.tsx
// import { useEffect, useState } from "react";
// import { View, Text, ScrollView, StyleSheet, Pressable, ActivityIndicator, Alert } from "react-native";
// import { router } from "expo-router";
// import { useAuth } from "@/hooks/useAuth";
// import { CarModelViewer } from "@/components/CarModelViewer";

// // TODO: swap for the actual model tied to this diagnosis result once
// // vehicle-specific models exist. For MVP this can stay a single shared glb.
// // import CarModelAsset from "@/assets/models/hyundai_iload_compressed.glb";
// import CarModelAsset from "@/assets/models/V2WireframedV2NEWabsoluteGIGAinsanelydecimatedhyundai.glb";


// export default function DiagnosisResultScreen() {
//   const { initializing, isLoggedIn, user } = useAuth();
//   const { plate, contract, analyzing, analyzeError, reset } = useJob();
//   const [saving, setSaving] = useState(false);

//   useEffect(() => {
//     if (!initializing && !isLoggedIn) router.replace("/login");
//   }, [initializing, isLoggedIn]);

//   if (initializing) return <View style={styles.center}><ActivityIndicator /></View>;
//   if (!isLoggedIn) return null;

//   const parts = contract?.damagedParts ?? [];

//   async function handleSaveAndReturn() {
//     if (!user || !contract?.vehicle) {
//       Alert.alert("Nothing to save", "Vehicle details aren't ready yet.");
//       return;
//     }

//     setSaving(true);
//     try {
//       await addCar({
//         make: contract.vehicle.make ?? "Unknown",
//         model: contract.vehicle.model ?? "Unknown",
//         year: Number(contract.vehicle.year) || new Date().getFullYear(),
//         plateNumber: plate?.trim().toUpperCase() || undefined,
//         status: "ready",
//         createdBy: user.uid,
//       });
//       reset();
//       router.replace("/");
//     } catch (err) {
//       console.error("Failed to save car", err);
//       Alert.alert("Couldn't save", "Try again in a moment.");
//     } finally {
//       setSaving(false);
//     }
//   }

//   return (
//     <View style={styles.container}>
//       <Text style={styles.title}>Diagnosis Result</Text>

//       <View style={styles.modelWrapper}>
//         <CarModelViewer source={CarModelAsset}/>
//         {/* Part highlight markers / tap targets will sit here as
//             absolutely-positioned views on top of the model, once the
//             model has named meshes to hit-test against. */}
//       </View>

//       <Text style={styles.subtitle}>Parts summary UI goes here.</Text>

//       {/* plate from OCR */}
//       <Text style={styles.label}>Number plate (OCR + editable)</Text>
//       <Text style={styles.plate}>{plate || "— none captured —"}</Text>

//       {/* analysis status */}
//       {analyzing && (
//         <View style={styles.row}><ActivityIndicator /><Text style={styles.dim}>still analysing…</Text></View>
//       )}
//       {analyzeError && <Text style={styles.err}>analysis failed: {analyzeError}</Text>}

//       {/* vehicle + transcript */}
//       {contract && (
//         <>
//           <Text style={styles.label}>Vehicle</Text>
//           <Text style={styles.body}>
//             {contract.vehicle?.make} {contract.vehicle?.model} {contract.vehicle?.year}
//             {"  "}({contract.vehicle?.slug})
//           </Text>

//           <Text style={styles.label}>Transcript (Whisper)</Text>
//           <Text style={styles.body}>{contract.transcript || "— none —"}</Text>

//           <Text style={styles.label}>Damaged parts → zones</Text>
//           {parts.length === 0 && <Text style={styles.dim}>no parts returned</Text>}
//           {parts.map((p: any, i: number) => {
//             const top = (p.candidates ?? []).find((c: any) => c.partId === p.suggestedPartId)
//               ?? (p.candidates ?? [])[0];
//             return (
//               <View key={i} style={styles.card}>
//                 <View style={styles.cardHead}>
//                   <Text style={styles.area}>{p.area}</Text>
//                   <Text style={styles.zone}>{p.zone ?? "no zone"}</Text>
//                 </View>
//                 {top && (
//                   <Text style={styles.partLine}>
//                     {top.displayName ?? top.partName} · {top.oemNumber ?? "no OEM"}
//                     {top.isOrderable ? "" : " · not orderable"}
//                   </Text>
//                 )}
//                 {p.needsReview && (
//                   <Text style={styles.review}>needs review: {(p.reviewReasons ?? []).join(", ")}</Text>
//                 )}
//                 {top?.matchReason && <Text style={styles.match}>{top.matchReason}</Text>}
//               </View>
//             );
//           })}
//         </>
//       )}

//       <Pressable
//         style={[styles.save, (!contract || saving) && styles.saveDisabled]}
//         onPress={handleSaveAndReturn}
//         disabled={!contract || saving}
//       >
//         {saving
//           ? <ActivityIndicator color="#fff" />
//           : <Text style={styles.saveText}>Save vehicle & return to dashboard</Text>}
//       </Pressable>

//       <Pressable style={styles.reset} onPress={() => { reset(); router.replace("/"); }}>
//         <Text style={styles.resetText}>Discard & start over</Text>
//       </Pressable>
//     </ScrollView>
//   );
// }

// const styles = StyleSheet.create({
//   container: { flex: 1, padding: 24, gap: 16 },
//   center: { flex: 1, alignItems: "center", justifyContent: "center" },
//   title: { fontSize: 22, fontWeight: "600" },
//   modelWrapper: {
//     height: 420,
//     borderRadius: 12,
//     overflow: "hidden",
//     backgroundColor: "#f2f2f2",
//   },
//   subtitle: { fontSize: 15, color: "#555" },
//   button: {
//     backgroundColor: "#111",
//     borderRadius: 8,
//     padding: 14,
//     alignItems: "center",
//     marginTop: 8,
//   },
//   buttonText: { color: "#fff", fontWeight: "600", fontSize: 16 },
// });
