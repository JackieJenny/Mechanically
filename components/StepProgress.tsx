import { type FC } from "react";
import { StyleSheet, Text, View } from "react-native";

export interface StepProgressProps {
  steps: string[];
  currentStep: number;
}

// Same palette as before — #17141F (ink), #5B4FE5 (active/brand), #6B6779
// (secondary text), #E4E1EC (track/light). No new colors introduced.

const StepProgress: FC<StepProgressProps> = ({ steps, currentStep }) => {
  const segments = Math.max(steps.length - 1, 1);
  const fillPercent = (Math.min(currentStep, segments) / segments) * 100;

  return (
    <View style={styles.container}>
      <View style={styles.trackRow}>
        <View style={styles.lineTrack} />
        <View style={[styles.lineFill, { width: `${fillPercent}%` }]} />

        <View style={styles.dotsRow}>
          {steps.map((step, index) => {
            const isCompleted = index < currentStep;
            const isActive = index === currentStep;
            const filled = isCompleted || isActive;

            return (
              <View key={`${step}-${index}`} style={styles.stepItem}>
                {isActive && <View style={styles.activeRing} />}
                <View style={[styles.dot, filled ? styles.filledDot : styles.upcomingDot]}>
                  {isCompleted ? (
                    <Text style={styles.checkmark}>✓</Text>
                  ) : (
                    <Text style={[styles.dotNumber, filled ? styles.dotNumberFilled : styles.dotNumberUpcoming]}>
                      {index + 1}
                    </Text>
                  )}
                </View>
                <Text style={[styles.label, isActive ? styles.activeLabel : isCompleted ? styles.completedLabel : styles.inactiveLabel]}>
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

const DOT_SIZE = 28;

const styles = StyleSheet.create({
  container: {
    width: "100%",
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  trackRow: {
    position: "relative",
    justifyContent: "center",
    paddingTop: 4,
  },
  lineTrack: {
    position: "absolute",
    left: 14,
    right: 14,
    height: 4,
    borderRadius: 999,
    backgroundColor: "#E4E1EC",
    top: DOT_SIZE / 2 + 4,
  },
  lineFill: {
    position: "absolute",
    left: 14,
    height: 4,
    borderRadius: 999,
    backgroundColor: "#5B4FE5",
    top: DOT_SIZE / 2 + 4,
  },
  dotsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    width: "100%",
    zIndex: 1,
  },
  stepItem: {
    flex: 1,
    alignItems: "center",
    minWidth: 0,
  },
  activeRing: {
    position: "absolute",
    top: -5,
    width: DOT_SIZE + 10,
    height: DOT_SIZE + 10,
    borderRadius: 999,
    backgroundColor: "rgba(91, 79, 229, 0.16)",
  },
  dot: {
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  filledDot: {
    backgroundColor: "#5B4FE5",
  },
  upcomingDot: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: "#6B6779",
  },
  checkmark: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  dotNumber: {
    fontSize: 12,
    fontWeight: "700",
  },
  dotNumberFilled: { color: "#FFFFFF" },
  dotNumberUpcoming: { color: "#6B6779" },
  label: {
    marginTop: 8,
    fontSize: 10,
    textAlign: "center",
    letterSpacing: 0.2,
  },
  activeLabel: {
    color: "#17141F",
    fontWeight: "700",
  },
  completedLabel: {
    color: "#17141F",
    fontWeight: "600",
  },
  inactiveLabel: {
    color: "#6B6779",
    fontWeight: "500",
  },
});

export default StepProgress;