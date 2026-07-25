import { type FC } from "react";
import { StyleSheet, View } from "react-native";

const EmptyCard: FC = () => {
  return <View style={styles.card} />;
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#F2F1F5",
    borderRadius: 20,
    padding: 20,
    minHeight: 96,
    marginBottom: 14,
    opacity: 0.7,
  },
});

export default EmptyCard;
