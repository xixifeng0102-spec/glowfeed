/**
 * RecapText Component
 *
 * Displays the recap with a "fog appearance" animation.
 * Words fade in and rise into position one by one, creating a
 * materializing-from-fog effect using Reanimated 3.
 *
 * Each word is wrapped in an Animated.View (not nested Animated.Text)
 * so that opacity/transform animations have proper native views to target.
 */
import React, { useEffect, useRef, useMemo, useState } from "react";
import { View, Text, StyleSheet } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
} from "react-native-reanimated";
import { COLORS, SPACING } from "../lib/constants";
import { FOG_WORD_DELAY, FOG_FADE_DURATION } from "../motion/motion";

interface RecapTextProps {
  /** The full text to reveal word by word */
  text: string;
  /** Callback fired when the fog animation completes */
  onComplete?: () => void;
}

/** A single word that fades in + rises on mount. */
function FogWord({ word }: { word: string }) {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(8);

  useEffect(() => {
    opacity.value = withTiming(1, {
      duration: FOG_FADE_DURATION,
      easing: Easing.out(Easing.cubic),
    });
    translateY.value = withTiming(0, {
      duration: FOG_FADE_DURATION,
      easing: Easing.out(Easing.cubic),
    });
  }, [opacity, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Animated.View style={animatedStyle}>
      <Text style={styles.text}>{word} </Text>
    </Animated.View>
  );
}

export default function RecapText({ text, onComplete }: RecapTextProps) {
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const words = useMemo(() => text.split(/\s+/).filter(Boolean), [text]);
  const [visibleCount, setVisibleCount] = useState(0);

  // Progressively add words at FOG_WORD_DELAY intervals
  useEffect(() => {
    if (words.length === 0) return;

    setVisibleCount(1);
    let count = 1;

    const interval = setInterval(() => {
      count++;
      setVisibleCount(count);
      if (count >= words.length) {
        clearInterval(interval);
      }
    }, FOG_WORD_DELAY);

    return () => clearInterval(interval);
  }, [words]);

  // Fire onComplete after all words visible + fade duration
  useEffect(() => {
    if (visibleCount < words.length || words.length === 0) return;

    const timer = setTimeout(() => {
      onCompleteRef.current?.();
    }, FOG_FADE_DURATION);

    return () => clearTimeout(timer);
  }, [visibleCount, words.length]);

  return (
    <View style={styles.container}>
      <View style={styles.wrapper}>
        {words.slice(0, visibleCount).map((word, i) => (
          <FogWord key={`${i}-${word}`} word={word} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  wrapper: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  text: {
    color: COLORS.textPrimary,
    fontSize: 16,
    lineHeight: 26,
    fontWeight: "400",
  },
});
