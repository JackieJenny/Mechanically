import { type FC } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import StatusBadge from "./StatusBadge";

export interface VehicleCardProps {
  title: string;
  subtitle: string;
  status?: string;
  statusVariant?: "success" | "pending";
  date: string;
  onPressMore: () => void;
  onPressMenu: () => void;
}

const VehicleCard: FC<VehicleCardProps> = ({
  title,
  subtitle,
  status,
  statusVariant,
  date,
  onPressMore,
  onPressMenu,
}) => {
  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
        <Pressable onPress={onPressMenu} style={styles.menuButton}>
          <Text style={styles.menuIcon}>⋯</Text>
        </Pressable>
      </View>

      {status ? <StatusBadge label={status} variant={statusVariant} /> : null}

      <View style={styles.footerRow}>
        <Text style={styles.date}>{date}</Text>
        <Pressable onPress={onPressMore} style={styles.linkButton}>
          <Text style={styles.linkText}>View More</Text>
          <Ionicons name="chevron-forward" size={16} color="#5B4FE5" />
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#F2F1F5",
    borderRadius: 20,
    padding: 20,
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  titleWrap: {
    flex: 1,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: "#17141F",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: "#7A7788",
    fontStyle: "italic",
  },
  menuButton: {
    padding: 4,
  },
  menuIcon: {
    fontSize: 22,
    fontWeight: "700",
    color: "#17141F",
  },
  footerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 16,
  },
  date: {
    fontSize: 13,
    color: "#7A7788",
    fontStyle: "italic",
    flex: 1,
  },
  linkButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  linkText: {
    color: "#5B4FE5",
    fontWeight: "700",
  },
});

export default VehicleCard;
