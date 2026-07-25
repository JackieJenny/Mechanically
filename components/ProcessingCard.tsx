import { type FC } from "react";
import { StyleSheet, Text, View } from "react-native";
import ProgressBar from "./ProgressBar";

export interface ProcessingCardProps {
  title: string;
  label: string;
}

const ProcessingCard: FC<ProcessingCardProps> = ({ title, label }) => {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.label}>{label}</Text>
      <ProgressBar progress={0.45} />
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
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: "#17141F",
    marginBottom: 10,
  },
  label: {
    fontSize: 15,
    color: "#7A7788",
    fontStyle: "italic",
    textAlign: "center",
    marginBottom: 2,
  },
});

export default ProcessingCard;
