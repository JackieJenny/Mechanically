import { type FC, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import CardMenu from "./CardMenu";
import StatusBadge from "./StatusBadge";

export interface VehicleCardProps {
  title: string;
  subtitle: string;
  status?: string;
  statusVariant?: "success" | "pending";
  date: string;
  moreLabel?: string;        
  onPressMore: () => void;
  onPressMenu?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

const VehicleCard: FC<VehicleCardProps> = ({
  title,
  subtitle,
  status,
  statusVariant,
  date,
  moreLabel,                 
  onPressMore,
  onPressMenu,
  onEdit,
  onDelete,
}) => {
  const [menuVisible, setMenuVisible] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState<
    { top: number; right: number } | undefined
  >();
  const menuButtonRef = useRef<View>(null);

  const openMenu = () => {
    if (menuButtonRef.current) {
      menuButtonRef.current.measureInWindow((x, y, width) => {
        setMenuAnchor({
          top: y + 28,
          right: 20,
        });
        setMenuVisible(true);
      });
    } else {
      setMenuVisible(true);
    }

    if (onPressMenu) {
      onPressMenu();
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
        <View ref={menuButtonRef} collapsable={false}>
          <Pressable onPress={openMenu} style={styles.menuButton}>
            <Text style={styles.menuIcon}>⋯</Text>
          </Pressable>
        </View>
      </View>

      {status ? <StatusBadge label={status} variant={statusVariant} /> : null}

      <View style={styles.footerRow}>
        <Text style={styles.date}>{date}</Text>
        <Pressable onPress={onPressMore} style={styles.linkButton}>
          <Text style={styles.linkText}>{moreLabel ?? "View More"}</Text>
          <Ionicons name="chevron-forward" size={16} color="#5B4FE5" />
        </Pressable>
      </View>

      <CardMenu
        visible={menuVisible}
        onClose={() => setMenuVisible(false)}
        onEdit={() => onEdit?.()}
        onDelete={() => onDelete?.()}
        anchorPosition={menuAnchor}
      />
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
