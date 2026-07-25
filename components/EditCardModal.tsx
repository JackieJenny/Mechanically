import { type FC, useEffect, useState } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

export interface EditCardModalProps {
  visible: boolean;
  initialValues: { title: string; subtitle: string; status?: string };
  onClose: () => void;
  onSave: (updated: { title: string; subtitle: string; status?: string }) => void;
}

const statusOptions = ["Ready", "Pending", "None"];

const EditCardModal: FC<EditCardModalProps> = ({
  visible,
  initialValues,
  onClose,
  onSave,
}) => {
  const [formState, setFormState] = useState(initialValues);

  useEffect(() => {
    if (visible) {
      setFormState(initialValues);
    }
  }, [visible, initialValues]);

  const handleSave = () => {
    onSave(formState);
    onClose();
  };

  return (
    <Modal transparent visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>Edit vehicle</Text>

          <Text style={styles.label}>Title</Text>
          <TextInput
            style={styles.input}
            value={formState.title}
            onChangeText={(value) => setFormState((prev) => ({ ...prev, title: value }))}
            placeholder="Vehicle title"
          />

          <Text style={styles.label}>Subtitle</Text>
          <TextInput
            style={styles.input}
            value={formState.subtitle}
            onChangeText={(value) => setFormState((prev) => ({ ...prev, subtitle: value }))}
            placeholder="Vehicle subtitle"
          />

          <Text style={styles.label}>Status</Text>
          <View style={styles.segmentedRow}>
            {statusOptions.map((option) => {
              const isSelected = formState.status === option || (option === "None" && !formState.status);
              return (
                <Pressable
                  key={option}
                  style={[styles.pill, isSelected ? styles.selectedPill : styles.unselectedPill]}
                  onPress={() =>
                    setFormState((prev) => ({
                      ...prev,
                      status: option === "None" ? undefined : option,
                    }))
                  }
                >
                  <Text style={[styles.pillText, isSelected ? styles.selectedPillText : styles.unselectedPillText]}>
                    {option}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.actions}>
            <Pressable style={styles.cancelButton} onPress={onClose}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable style={styles.saveButton} onPress={handleSave}>
              <Text style={styles.saveText}>Save</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(23, 20, 31, 0.25)",
  },
  sheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 28,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: "#17141F",
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#5B4FE5",
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: "#E4E1EC",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
    color: "#17141F",
  },
  segmentedRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 20,
  },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  selectedPill: {
    backgroundColor: "#5B4FE5",
  },
  unselectedPill: {
    backgroundColor: "#F2F1F5",
    borderWidth: 1,
    borderColor: "#E4E1EC",
  },
  pillText: {
    fontSize: 13,
    fontWeight: "700",
  },
  selectedPillText: {
    color: "#FFFFFF",
  },
  unselectedPillText: {
    color: "#17141F",
  },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 8,
  },
  cancelButton: {
    borderWidth: 1,
    borderColor: "#D8D5E0",
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  cancelText: {
    color: "#17141F",
    fontWeight: "700",
  },
  saveButton: {
    backgroundColor: "#5B4FE5",
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  saveText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
});

export default EditCardModal;
