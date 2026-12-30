/**
 * RefreshSpinner Component
 *
 * Orange ActivityIndicator used as the loading indicator
 * for pull-to-refresh and list loading states.
 */
import React from "react";
import { ActivityIndicator, View, StyleSheet } from "react-native";
import { COLORS, SPACING } from "../lib/constants";

interface RefreshSpinnerProps {
  /** Size of the spinner — defaults to "large" */
  size?: "small" | "large";
}

export default function RefreshSpinner({ size = "large" }: RefreshSpinnerProps) {
  return (
    <View style={styles.container}>
      <ActivityIndicator size={size} color={COLORS.accent} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: SPACING.lg,
    alignItems: "center",
    justifyContent: "center",
  },
});
