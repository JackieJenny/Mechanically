import { type FC } from "react";
import { StyleSheet, View } from "react-native";

export interface ProgressBarProps {
  progress: number;
}

const ProgressBar: FC<ProgressBarProps> = ({ progress }) => {
  const safeProgress = Math.max(0, Math.min(1, progress));

  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${safeProgress * 100}%` }]} />
    </View>
  );
};

const styles = StyleSheet.create({
  track: {
    height: 8,
    width: "100%",
    backgroundColor: "#E4E1EC",
    borderRadius: 999,
    overflow: "hidden",
    marginTop: 10,
  },
  fill: {
    height: "100%",
    backgroundColor: "#5B4FE5",
    borderRadius: 999,
  },
});

export default ProgressBar;
