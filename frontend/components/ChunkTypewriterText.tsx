/**
 * ChunkTypewriterText Component
 *
 * A typewriter-style text reveal that types in chunks of 2-4 characters
 * at a time (not letter-by-letter) for a natural, newsroom feel.
 *
 * Features:
 * - Chunk-based typing (2-4 chars per tick)
 * - Punctuation pauses (comma/period 140ms, colon 180ms, em dash 160ms)
 * - Random jitter (+-18ms) to avoid mechanical rhythm
 * - Orange blinking cursor (#F58220) during typing, disappears when complete
 */
import React, { useState, useEffect, useRef } from "react";
import { View, Text, StyleSheet } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  cancelAnimation,
} from "react-native-reanimated";
import { COLORS } from "../lib/constants";
import { getChunkSize, getDelay } from "../lib/typewriter";

/** Cursor blink interval (ms). */
const CURSOR_BLINK_MS = 500;

/** Cursor color — MSTR-style brand orange. */
const CURSOR_COLOR = COLORS.accentOrange;

interface ChunkTypewriterTextProps {
  /** The full text to type out. */
  text: string;
  /** Text style overrides. */
  style?: object;
  /** Callback fired when typing completes. */
  onComplete?: () => void;
}

export default function ChunkTypewriterText({
  text,
  style,
  onComplete,
}: ChunkTypewriterTextProps) {
  const [visibleLength, setVisibleLength] = useState(0);
  const [isComplete, setIsComplete] = useState(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  // Cursor blink animation
  const cursorOpacity = useSharedValue(1);

  useEffect(() => {
    cursorOpacity.value = withRepeat(
      withSequence(
        withTiming(0, { duration: CURSOR_BLINK_MS }),
        withTiming(1, { duration: CURSOR_BLINK_MS })
      ),
      -1 // infinite
    );

    return () => {
      cancelAnimation(cursorOpacity);
    };
  }, [cursorOpacity]);

  const cursorStyle = useAnimatedStyle(() => ({
    opacity: cursorOpacity.value,
  }));

  // Typing loop
  useEffect(() => {
    if (!text || text.length === 0) {
      setIsComplete(true);
      onCompleteRef.current?.();
      return;
    }

    let pos = 0;
    setVisibleLength(0);
    setIsComplete(false);

    const timerRef = { current: null as ReturnType<typeof setTimeout> | null };

    function scheduleNext() {
      const chunkSize = getChunkSize();
      const nextPos = Math.min(pos + chunkSize, text.length);
      const chunk = text.slice(pos, nextPos);
      const delay = getDelay(chunk);

      const timer = setTimeout(() => {
        pos = nextPos;
        setVisibleLength(pos);

        if (pos >= text.length) {
          setIsComplete(true);
          onCompleteRef.current?.();
        } else {
          scheduleNext();
        }
      }, delay);

      timerRef.current = timer;
    }

    scheduleNext();

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [text]);

  const visibleText = text.slice(0, visibleLength);

  return (
    <View style={styles.container}>
      <Text style={[styles.text, style]}>
        {visibleText}
        {/* Blinking cursor — only visible while typing */}
        {!isComplete ? (
          <Animated.Text style={[styles.cursor, cursorStyle]}>
            |
          </Animated.Text>
        ) : null}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  text: {
    color: COLORS.textPrimary,
    fontSize: 16,
    lineHeight: 26,
  },
  cursor: {
    color: CURSOR_COLOR,
    fontWeight: "300",
    fontSize: 18,
  },
});
