/**
 * TypingIndicator Component
 *
 * ChatGPT-style animated typing dots for the AI chat.
 * Three dots pulse in sequence using react-native-reanimated.
 */
import React, { useEffect } from "react";
import { View, StyleSheet } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
} from "react-native-reanimated";
import { COLORS, SPACING } from "../lib/constants";

const DOT_SIZE = 8;
const BOUNCE_HEIGHT = -6;
const DURATION = 300;
const STAGGER = 150;

function Dot({ delay }: { delay: number }) {
  const translateY = useSharedValue(0);
  const opacity = useSharedValue(0.4);

  useEffect(() => {
    translateY.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(BOUNCE_HEIGHT, { duration: DURATION, easing: Easing.out(Easing.ease) }),
          withTiming(0, { duration: DURATION, easing: Easing.in(Easing.ease) })
        ),
        -1,
        false
      )
    );
    opacity.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(1, { duration: DURATION, easing: Easing.out(Easing.ease) }),
          withTiming(0.4, { duration: DURATION, easing: Easing.in(Easing.ease) })
        ),
        -1,
        false
      )
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity: opacity.value,
  }));

  return <Animated.View style={[styles.dot, animatedStyle]} />;
}

export default function TypingIndicator() {
  return (
    <View style={styles.container}>
      <View style={styles.bubble}>
        <View style={styles.dotsRow}>
          <Dot delay={0} />
          <Dot delay={STAGGER} />
          <Dot delay={STAGGER * 2} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
  },
  bubble: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 18,
    borderBottomLeftRadius: 4,
    paddingHorizontal: SPACING.md,
    paddingVertical: 14,
    alignSelf: "flex-start",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  dotsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    height: DOT_SIZE + Math.abs(BOUNCE_HEIGHT),
    justifyContent: "center",
    paddingTop: Math.abs(BOUNCE_HEIGHT),
  },
  dot: {
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: DOT_SIZE / 2,
    backgroundColor: COLORS.textSecondary,
  },
});
