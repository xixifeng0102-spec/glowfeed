/**
 * ScreenBackground
 *
 * Dark-on-dark gradient with an optional accent glow spot.
 * Wrap screen content inside this component.
 */
import React from "react";
import { View, StyleSheet, Dimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { COLORS } from "../lib/constants";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

interface ScreenBackgroundProps {
  children: React.ReactNode;
  /** Show a subtle accent glow spot in the top-right (best for welcome). */
  showGlow?: boolean;
}

const GLOW_SIZE = SCREEN_WIDTH * 1.2;

export default function ScreenBackground({
  children,
  showGlow = false,
}: ScreenBackgroundProps) {
  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[
          COLORS.backgroundGradientStart,
          COLORS.backgroundGradientMid,
          COLORS.backgroundGradientEnd,
        ]}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />

      {showGlow ? (
        <View style={styles.glowContainer} pointerEvents="none">
          <View style={styles.glowSpot} />
        </View>
      ) : null}

      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  glowContainer: {
    ...StyleSheet.absoluteFillObject,
    overflow: "hidden",
  },
  glowSpot: {
    position: "absolute",
    top: -GLOW_SIZE * 0.3,
    right: -GLOW_SIZE * 0.3,
    width: GLOW_SIZE,
    height: GLOW_SIZE,
    borderRadius: GLOW_SIZE / 2,
    backgroundColor: COLORS.accentGlow,
    opacity: 0.03,
  },
});
