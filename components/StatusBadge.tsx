import { type FC } from "react";
import { StyleSheet, Text, View } from "react-native";

export interface StatusBadgeProps {
  label: string;
  variant?: "success" | "pending" | "default";
}

const StatusBadge: FC<StatusBadgeProps> = ({ label, variant = "default" }) => {
  const containerStyle =
    variant === "success"
      ? styles.successContainer
      : variant === "pending"
        ? styles.pendingContainer
        : styles.defaultContainer;

  const textStyle =
    variant === "success"
      ? styles.successText
      : variant === "pending"
        ? styles.pendingText
        : styles.defaultText;

  return (
    <View style={[styles.container, containerStyle]}>
      <Text style={[styles.text, textStyle]}>{label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    marginTop: 8,
  },
  successContainer: {
    backgroundColor: "#B7EFA0",
  },
  pendingContainer: {
    backgroundColor: "#E8E2FF",
  },
  defaultContainer: {
    backgroundColor: "#E9E8EE",
  },
  text: {
    fontSize: 12,
    fontWeight: "700",
  },
  successText: {
    color: "#2D5A1A",
  },
  pendingText: {
    color: "#4F3FDD",
  },
  defaultText: {
    color: "#3C3A47",
  },
});

export default StatusBadge;
