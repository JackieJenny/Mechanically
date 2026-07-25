import { type FC } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";

export interface CardMenuProps {
  visible: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  anchorPosition?: { top: number; right: number };
}

const CardMenu: FC<CardMenuProps> = ({
  visible,
  onClose,
  onEdit,
  onDelete,
  anchorPosition,
}) => {
  if (!visible) {
    return null;
  }

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.overlay} onPress={onClose}>
        <View
          style={[
            styles.menu,
            anchorPosition
              ? {
                  top: anchorPosition.top,
                  right: anchorPosition.right,
                }
              : undefined,
          ]}
        >
          <Pressable
            style={styles.row}
            onPress={() => {
              onEdit();
              onClose();
            }}
          >
            <Text style={styles.rowText}>Edit</Text>
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            style={styles.row}
            onPress={() => {
              onDelete();
              onClose();
            }}
          >
            <Text style={[styles.rowText, styles.deleteText]}>Delete</Text>
          </Pressable>
        </View>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "transparent",
  },
  menu: {
    position: "absolute",
    width: 140,
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    paddingVertical: 6,
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  row: {
    height: 44,
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  rowText: {
    color: "#17141F",
    fontSize: 14,
    fontWeight: "600",
  },
  deleteText: {
    color: "#E5484D",
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: "#E9E8EE",
    marginHorizontal: 8,
  },
});

export default CardMenu;
