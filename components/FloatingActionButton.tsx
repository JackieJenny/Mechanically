import { type FC, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export interface FloatingActionButtonProps {
  onPress: () => void;
}

const FloatingActionButton: FC<FloatingActionButtonProps> = ({ onPress }) => {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <View style={styles.container}>
      <Pressable
        style={[styles.button, isHovered && styles.buttonHovered]}
        onPress={onPress}
        onHoverIn={() => setIsHovered(true)}
        onHoverOut={() => setIsHovered(false)}
      >
        <Ionicons name="add" size={28} color="#FFFFFF" />
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 24,
    alignItems: "center",
  },
  button: {
    width: 100,
    height: 100,
    borderRadius: 30,
    backgroundColor: "#5B4FE5",
    alignItems: "center",
    justifyContent: "center",
    elevation: 6,
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  buttonHovered: {
    transform: [{ scale: 1.04 }],
    shadowOpacity: 0.24,
    shadowRadius: 12,
  },
});

export default FloatingActionButton;
