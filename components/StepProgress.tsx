import { type FC } from "react";
import { StyleSheet, Text, View } from "react-native";

export interface StepProgressProps {
  steps: string[];
  currentStep: number;
}

const StepProgress: FC<StepProgressProps> = ({ steps, currentStep }) => {
  return (
    <View style={styles.container}>
      <View style={styles.trackRow}>
        <View style={styles.line} />
        <View style={styles.dotsRow}>
          {steps.map((step, index) => {
            const isActive = index === currentStep;

            return (
              <View key={`${step}-${index}`} style={styles.stepItem}>
                <View
                  style={[
                    styles.dot,
                    isActive ? styles.activeDot : styles.inactiveDot,
                  ]}
                />
                <Text
                  style={[
                    styles.label,
                    isActive ? styles.activeLabel : styles.inactiveLabel,
                  ]}
                >
                  {step}
                </Text>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: "100%",
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  trackRow: {
    position: "relative",
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 4,
  },
  line: {
    position: "absolute",
    left: 8,
    right: 8,
    height: 6,
    borderRadius: 999,
    backgroundColor: "#17141F",
    top: 16,
  },
  dotsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    width: "100%",
    zIndex: 1,
  },
  stepItem: {
    flex: 1,
    alignItems: "center",
    minWidth: 0,
  },
  dot: {
    width: 30,
    height: 30,
    borderRadius: 999,
  },
  activeDot: {
    backgroundColor: "#5B4FE5",
  },
  inactiveDot: {
    backgroundColor: "#17141F",
  },
  label: {
    marginTop: 8,
    fontSize: 9,
    textAlign: "center",
  },
  activeLabel: {
    color: "#17141F",
    fontWeight: "700",
  },
  inactiveLabel: {
    color: "#6B6779",
    fontWeight: "500",
  },
});

export default StepProgress;
