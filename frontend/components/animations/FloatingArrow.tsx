/**
 * FloatingArrow Component (Swipe Hint Pill)
 *
 * A polished swipe-up indicator for the recap screen.
 * Features:
 * - Ionicons chevron-up icon
 * - Pill/capsule shape with animated border shimmer
 * - Gentle float animation on the chevron
 * - Integrated "Swipe up for today's feed" label
 */
import React, { useEffect } from "react";
import { View, Text, StyleSheet } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
  interpolate,
} from "react-native-reanimated";
import { COLORS } from "../../lib/constants";
import {
  SWIPE_HINT_FLOAT_DURATION,
  SWIPE_HINT_FLOAT_DISTANCE,
  SWIPE_HINT_SHIMMER_DURATION,
} from "../../motion/motion";

export default function FloatingArrow() {
  const floatY = useSharedValue(0);
  const shimmerProgress = useSharedValue(0);

  useEffect(() => {
    // Gentle float: up and down, infinite
    floatY.value = withRepeat(
      withSequence(
        withTiming(-SWIPE_HINT_FLOAT_DISTANCE, {
          duration: SWIPE_HINT_FLOAT_DURATION,
          easing: Easing.inOut(Easing.sin),
        }),
        withTiming(0, {
          duration: SWIPE_HINT_FLOAT_DURATION,
          easing: Easing.inOut(Easing.sin),
        }),
      ),
      -1,
      false,
    );

    // Border shimmer: 0 → 1 → 0, infinite
    shimmerProgress.value = withRepeat(
      withSequence(
        withTiming(1, {
          duration: SWIPE_HINT_SHIMMER_DURATION,
          easing: Easing.inOut(Easing.ease),
        }),
        withTiming(0, {
          duration: SWIPE_HINT_SHIMMER_DURATION,
          easing: Easing.inOut(Easing.ease),
        }),
      ),
      -1,
      false,
    );
  }, [floatY, shimmerProgress]);

  const chevronStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: floatY.value }],
  }));

  const pillBorderStyle = useAnimatedStyle(() => ({
    borderColor: `rgba(255, 122, 0, ${interpolate(
      shimmerProgress.value,
      [0, 1],
      [0.15, 0.4],
    )})`,
  }));

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.pill, pillBorderStyle]}>
        <Animated.View style={chevronStyle}>
          <Text style={styles.chevron}>&#8593;</Text>
        </Animated.View>
        <Text style={styles.label}>Swipe up for today's feed</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    paddingVertical: 16,
  },
  pill: {
    flexDirection: "column",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(255, 122, 0, 0.15)",
    backgroundColor: "rgba(28, 28, 30, 0.6)",
    gap: 4,
  },
  chevron: {
    color: COLORS.accent,
    fontSize: 20,
    fontWeight: "600",
    lineHeight: 24,
  },
  label: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: "500",
    letterSpacing: 0.3,
  },
});
