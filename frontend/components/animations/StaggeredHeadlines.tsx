/**
 * StaggeredHeadlines Component
 *
 * Animates headlines with a line-by-line fade-in within each source:
 * 1. Measure actual visual line breaks via onTextLayout
 * 2. Fade in each visual line sequentially (opacity + translateY)
 * 3. When all lines of one source finish, start the next source
 */
import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  type TextLayoutEventData,
  type NativeSyntheticEvent,
} from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
  Easing,
} from "react-native-reanimated";
import { COLORS, SPACING, FONTS } from "../../lib/constants";
import {
  HEADLINE_STAGGER_DELAY,
  HEADLINE_LINE_STAGGER_DELAY,
  HEADLINE_FADE_DURATION,
  HEADLINE_FADE_TRANSLATE_Y,
} from "../../motion/motion";

// ---------------------------------------------------------------------------
// Single animated line
// ---------------------------------------------------------------------------

interface FadeInLineProps {
  text: string;
  delay: number;
}

function FadeInLine({ text, delay }: FadeInLineProps) {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(HEADLINE_FADE_TRANSLATE_Y);

  useEffect(() => {
    opacity.value = withDelay(
      delay,
      withTiming(1, {
        duration: HEADLINE_FADE_DURATION,
        easing: Easing.out(Easing.cubic),
      })
    );
    translateY.value = withDelay(
      delay,
      withTiming(0, {
        duration: HEADLINE_FADE_DURATION,
        easing: Easing.out(Easing.cubic),
      })
    );
  }, [delay, opacity, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Animated.View style={animatedStyle}>
      <Text style={styles.headline}>{text}</Text>
    </Animated.View>
  );
}

// ---------------------------------------------------------------------------
// Single headline — measures lines then animates them
// ---------------------------------------------------------------------------

interface LineByLineHeadlineProps {
  text: string;
  /** Base delay before this headline starts animating (ms) */
  baseDelay: number;
  /** Called with total animation duration once lines are measured */
  onMeasured: (totalDuration: number) => void;
}

function LineByLineHeadline({
  text,
  baseDelay,
  onMeasured,
}: LineByLineHeadlineProps) {
  const [lines, setLines] = useState<string[] | null>(null);

  const handleTextLayout = useCallback(
    (e: NativeSyntheticEvent<TextLayoutEventData>) => {
      const measured = e.nativeEvent.lines.map((l) => l.text);
      setLines(measured);
      // Total time = (numLines - 1) * lineStagger + fadeDuration
      const total =
        (measured.length - 1) * HEADLINE_LINE_STAGGER_DELAY +
        HEADLINE_FADE_DURATION;
      onMeasured(total);
    },
    [onMeasured]
  );

  // Hidden text to measure line breaks
  if (lines === null) {
    return (
      <Text
        style={[styles.headline, styles.hidden]}
        onTextLayout={handleTextLayout}
      >
        {text}
      </Text>
    );
  }

  // Animated lines
  return (
    <View>
      {lines.map((line, i) => (
        <FadeInLine
          key={i}
          text={line}
          delay={baseDelay + i * HEADLINE_LINE_STAGGER_DELAY}
        />
      ))}
    </View>
  );
}

// ---------------------------------------------------------------------------
// StaggeredHeadlines — Main component
// ---------------------------------------------------------------------------

interface StaggeredHeadlinesProps {
  headlines: string[];
}

export default function StaggeredHeadlines({
  headlines,
}: StaggeredHeadlinesProps) {
  // Track the cumulative base delay for each headline.
  // As each headline measures its lines, we calculate when the next one starts.
  const [baseDelays, setBaseDelays] = useState<number[]>([]);
  const [ready, setReady] = useState(false);

  // Reset when headlines change
  useEffect(() => {
    if (headlines.length === 0) return;
    setBaseDelays(new Array(headlines.length).fill(-1));
    setReady(false);
  }, [headlines]);

  const handleMeasured = useCallback(
    (index: number, duration: number) => {
      setBaseDelays((prev) => {
        const next = [...prev];
        next[index] = duration;

        // Check if all are measured
        if (next.every((d) => d >= 0)) {
          // Calculate cumulative delays
          const cumulative = new Array(next.length).fill(0);
          for (let i = 1; i < next.length; i++) {
            cumulative[i] =
              cumulative[i - 1] + next[i - 1] + HEADLINE_STAGGER_DELAY;
          }
          setReady(true);
          return cumulative;
        }
        return next;
      });
    },
    []
  );

  if (headlines.length === 0) return null;

  return (
    <View style={styles.container}>
      {headlines.map((headline, index) => (
        <LineByLineHeadline
          key={index}
          text={headline}
          baseDelay={ready ? baseDelays[index] : 0}
          onMeasured={(duration) => handleMeasured(index, duration)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: SPACING.lg,
  },
  headline: {
    color: COLORS.textPrimary,
    fontSize: 21,
    fontFamily: FONTS.semiBold,
    fontWeight: "600",
    lineHeight: 28,
    opacity: 0.92,
  },
  hidden: {
    position: "absolute",
    opacity: 0,
  },
});
