import { type FC, useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";

export interface ProgressBarProps {
  progress: number;
}

// Same palette as before — #E4E1EC (track), #5B4FE5 (fill). No new colors.

const ProgressBar: FC<ProgressBarProps> = ({ progress }) => {
  const safeProgress = Math.max(0, Math.min(1, progress));
  const widthAnim = useRef(new Animated.Value(safeProgress)).current;

  useEffect(() => {
    Animated.timing(widthAnim, {
      toValue: safeProgress,
      duration: 350,
      useNativeDriver: false, // width isn't supported by the native driver
    }).start();
  }, [safeProgress, widthAnim]);

  return (
    <View style={styles.track}>
      <Animated.View
        style={[
          styles.fill,
          {
            width: widthAnim.interpolate({
              inputRange: [0, 1],
              outputRange: ["0%", "100%"],
            }),
          },
        ]}
      />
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