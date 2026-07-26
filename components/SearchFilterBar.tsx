import { useState } from "react";
import { View, Text, TextInput, Pressable, StyleSheet, LayoutAnimation, Platform, UIManager } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import SortSheet, { SortOption } from "./SortSheet";

if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const FILTERS = ["All", "Pending", "Ready", "Ordered"] as const;
export type FilterOption = (typeof FILTERS)[number];

const SORT_OPTIONS: { label: string; value: SortOption }[] = [
  { label: "Most Recent", value: "recent" },
  { label: "Oldest First", value: "oldest" },
  { label: "Status", value: "status" },
  { label: "Car Plate (A-Z)", value: "plate" },
  { label: "Vehicle Make (A-Z)", value: "make" },
];

type Props = {
  search: string;
  onSearchChange: (text: string) => void;
  activeFilter: FilterOption;
  onFilterChange: (f: FilterOption) => void;
  sort: SortOption;
  onSortChange: (s: SortOption) => void;
};

export default function SearchFilterBar({
  search, onSearchChange, activeFilter, onFilterChange, sort, onSortChange,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const [sortSheetOpen, setSortSheetOpen] = useState(false);

  const toggleExpanded = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded((e) => !e);
  };

  const sortLabel = SORT_OPTIONS.find((o) => o.value === sort)?.label ?? "Most Recent";

  return (
    <View style={styles.card}>
      <View style={styles.searchRow}>
        <Ionicons name="search" size={18} color="#9a9a9a" />
        <TextInput
          style={styles.input}
          value={search}
          onChangeText={onSearchChange}
          placeholder="Search for Vehicle"
          placeholderTextColor="#9a9a9a"
        />
        <Pressable onPress={toggleExpanded} hitSlop={8}>
          <Ionicons name="options-outline" size={20} color={expanded ? "#5B4FE5" : "#555"} />
        </Pressable>
      </View>

      {expanded && (
        <View style={styles.expanded}>
          <Text style={styles.label}>Filter by:</Text>
          <View style={styles.pillRow}>
            {FILTERS.map((f) => {
              const on = f === activeFilter;
              return (
                <Pressable key={f} onPress={() => onFilterChange(f)} style={[styles.pill, on && styles.pillOn]}>
                  <Text style={[styles.pillText, on && styles.pillTextOn]}>{f}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.label, { marginTop: 14 }]}>Sort by:</Text>
          <Pressable style={styles.sortBox} onPress={() => setSortSheetOpen(true)}>
            <Text style={styles.sortBoxText}>{sortLabel}</Text>
            <Ionicons name="chevron-down" size={18} color="#666" />
          </Pressable>
        </View>
      )}

      <SortSheet
        visible={sortSheetOpen}
        options={SORT_OPTIONS}
        selected={sort}
        onSelect={(v) => { onSortChange(v); setSortSheetOpen(false); }}
        onClose={() => setSortSheetOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: "#F5F5F7", borderRadius: 20, paddingHorizontal: 16 },
  searchRow: { flexDirection: "row", alignItems: "center", gap: 10, height: 48 },
  input: { flex: 1, fontSize: 15, color: "#111" },
  expanded: { paddingBottom: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "#ddd", marginTop: 4, paddingTop: 12 },
  label: { fontSize: 12, color: "#777", marginBottom: 8 },
  pillRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, borderWidth: 1, borderColor: "#ccc", backgroundColor: "#fff" },
  pillOn: { backgroundColor: "#5B4FE5", borderColor: "#5B4FE5" },
  pillText: { fontSize: 13, fontWeight: "600", color: "#333" },
  pillTextOn: { color: "#fff" },
  sortBox: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderWidth: 1, borderColor: "#ccc", borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: "#fff" },
  sortBoxText: { fontSize: 14, fontWeight: "600", color: "#111" },
});