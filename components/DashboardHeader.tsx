import { type FC } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export interface DashboardHeaderProps {
  userName: string;
  onLogout: () => void;
}

const DashboardHeader: FC<DashboardHeaderProps> = ({ userName, onLogout }) => {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { paddingTop: insets.top + 12 }]}>
      <Text style={styles.greeting}>Hello, {userName}</Text>

      <Pressable
        accessibilityRole="button"
        hitSlop={8}
        onPress={onLogout}
        style={({ pressed }) => [
          styles.logoutButton,
          pressed && styles.logoutButtonPressed,
        ]}
      >
        <Ionicons name="log-out-outline" size={24} color="#17141F" />
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  greeting: {
    fontSize: 28,
    fontWeight: "700",
    color: "#17141F",
    letterSpacing: -0.4,
  },
  logoutButton: {
    padding: 4,
    borderRadius: 999,
  },
  logoutButtonPressed: {
    opacity: 0.6,
  },
});

export default DashboardHeader;