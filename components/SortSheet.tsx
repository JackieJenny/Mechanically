import { Modal, View, Text, Pressable, StyleSheet } from "react-native";

export type SortOption = "recent" | "oldest" | "status" | "plate" | "make";

type Props = {
  visible: boolean;
  options: { label: string; value: SortOption }[];
  selected: SortOption;
  onSelect: (v: SortOption) => void;
  onClose: () => void;
};

export default function SortSheet({ visible, options, selected, onSelect, onClose }: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <Text style={styles.title}>Sort by:</Text>
          {options.map((o) => {
            const on = o.value === selected;
            return (
              <Pressable key={o.value} style={styles.row} onPress={() => onSelect(o.value)}>
                <Text style={styles.rowText}>{o.label}</Text>
                <View style={[styles.radio, on && styles.radioOn]}>
                  {on && <View style={styles.radioDot} />}
                </View>
              </Pressable>
            );
          })}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" },
  sheet: { backgroundColor: "#fff", borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
  title: { fontSize: 20, fontWeight: "800", marginBottom: 16 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "#eee" },
  rowText: { fontSize: 16, color: "#111" },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: "#bbb", alignItems: "center", justifyContent: "center" },
  radioOn: { borderColor: "#5B4FE5" },
  radioDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: "#5B4FE5" },
});