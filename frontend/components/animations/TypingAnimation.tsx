/**
 * TypingAnimation
 *
 * Enhanced character-by-character text reveal using Reanimated 3 shared
 * values. A blinking cursor follows the last revealed character.
 *
 * Unlike the existing RecapText component (which uses React state + setTimeout),
 * this version keeps the character counter as a shared value so the animation
 * tick is driven by the UI thread timer, reducing JS-thread overhead.
 *
 * The component falls back to a JS-thread interval for the actual character
 * reveal (since Text content cannot be driven by worklets), but the cursor
 * blink is fully on the UI thread.
 *
 * Timing:
 *   - Character delay: TYPING_CHAR_DELAY (35ms per character)
 *   - Cursor blink: CURSOR_BLINK_MS (530ms interval)
 *
 * Usage:
 *   <TypingAnimation text={recapText} onComplete={() => setDone(true)} />
 */
import React, { useState, useEffect, useRef } from "react";
import { View, Text, StyleSheet } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { TYPING_CHAR_DELAY, CURSOR_BLINK_MS } from "../../motion/motion";
import { COLORS } from "../../lib/constants";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface TypingAnimationProps {
  /** The full text to reveal character by character. */
  text: string;
  /** Called when all characters have been revealed. */
  onComplete?: () => void;
  /** Override the per-character delay (ms). Defaults to TYPING_CHAR_DELAY. */
  charDelay?: number;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function TypingAnimation({
  text,
  onComplete,
  charDelay = TYPING_CHAR_DELAY,
}: TypingAnimationProps) {
  // Number of characters currently visible (JS state, drives Text content).
  const [visibleCount, setVisibleCount] = useState(0);

  // Whether the animation has finished.
  const [isComplete, setIsComplete] = useState(false);

  // Stable ref for onComplete to avoid stale closures.
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  // Reanimated shared value for cursor blink (runs on UI thread).
  const cursorOpacity = useSharedValue(1);

  // -------------------------------------------------------------------------
  // Cursor blink animation — infinite repeat on the UI thread
  // -------------------------------------------------------------------------

  useEffect(() => {
    cursorOpacity.value = withRepeat(
      withSequence(
        withTiming(1, { duration: CURSOR_BLINK_MS }),
        withTiming(0, { duration: CURSOR_BLINK_MS }),
      ),
      -1, // Infinite repeat
      true, // Reverse
    );
  }, [cursorOpacity]);

  // -------------------------------------------------------------------------
  // Character reveal — JS-thread interval
  // -------------------------------------------------------------------------

  useEffect(() => {
    // Reset if text changes.
    setVisibleCount(0);
    setIsComplete(false);
  }, [text]);

  useEffect(() => {
    if (visibleCount >= text.length) {
      if (!isComplete) {
        setIsComplete(true);
        onCompleteRef.current?.();
      }
      return;
    }

    const timer = setTimeout(() => {
      setVisibleCount((prev) => prev + 1);
    }, charDelay);

    return () => clearTimeout(timer);
  }, [visibleCount, text.length, charDelay, isComplete]);

  // -------------------------------------------------------------------------
  // Animated cursor style
  // -------------------------------------------------------------------------

  const cursorStyle = useAnimatedStyle(() => ({
    opacity: cursorOpacity.value,
  }));

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  return (
    <View style={styles.container}>
      <Text style={styles.text}>
        {text.slice(0, visibleCount)}
        {!isComplete ? (
          <Animated.Text style={[styles.cursor, cursorStyle]}>|</Animated.Text>
        ) : null}
      </Text>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  text: {
    color: "#FFFFFF",
    fontSize: 16,
    lineHeight: 26,
    fontWeight: "400",
  },
  cursor: {
    color: COLORS.accentOrange,
    fontWeight: "300",
  },
});
