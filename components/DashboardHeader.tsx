import { type FC } from "react";
import { StyleSheet, Text, View } from "react-native";

export interface DashboardHeaderProps {
  userName: string;
}

const DashboardHeader: FC<DashboardHeaderProps> = ({ userName }) => {
  return (
    <View style={styles.container}>
      <Text style={styles.greeting}>Hello, {userName}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 10,
  },
  greeting: {
    fontSize: 28,
    fontWeight: "700",
    color: "#17141F",
    letterSpacing: -0.4,
  },
});

export default DashboardHeader;
