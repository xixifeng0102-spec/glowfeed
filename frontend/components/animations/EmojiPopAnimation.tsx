/**
 * EmojiPopAnimation
 *
 * Wraps an emoji element and plays a "pop" scale animation when `trigger`
 * transitions to true. The emoji scales 1.0 -> 1.25 -> 1.0 using a bouncy
 * EMOJI_POP_SPRING to create a satisfying reaction effect.
 *
 * Haptics:
 *   - Emoji select (trigger goes true): Haptics.impactAsync(Light)
 *   - Successful post (onPostSuccess callback): Haptics.impactAsync(Medium)
 *
 * Usage:
 *   <EmojiPopAnimation trigger={isSelected}>
 *     <Text style={{ fontSize: 32 }}>{emoji}</Text>
 *   </EmojiPopAnimation>
 */
import React, { useEffect, useCallback } from "react";
import { StyleSheet } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSequence,
  withSpring,
  runOnJS,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { EMOJI_POP_SPRING } from "../../motion/motion";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Peak scale during the pop animation. */
const POP_SCALE = 1.25;

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface EmojiPopAnimationProps {
  /** When this transitions from false to true, the pop animation plays. */
  trigger: boolean;
  /** Optional callback fired after a successful emoji post — fires medium haptic. */
  onPostSuccess?: () => void;
  /** The emoji content to wrap. */
  children: React.ReactNode;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function EmojiPopAnimation({
  trigger,
  onPostSuccess,
  children,
}: EmojiPopAnimationProps) {
  const scale = useSharedValue(1);

  // -------------------------------------------------------------------------
  // Haptic helpers
  // -------------------------------------------------------------------------

  const fireSelectHaptic = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  const firePostSuccessHaptic = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onPostSuccess?.();
  }, [onPostSuccess]);

  // -------------------------------------------------------------------------
  // Trigger the pop animation when `trigger` becomes true
  // -------------------------------------------------------------------------

  useEffect(() => {
    if (trigger) {
      // Scale up to POP_SCALE then spring back to 1.0.
      scale.value = withSequence(
        withSpring(POP_SCALE, EMOJI_POP_SPRING),
        withSpring(1, EMOJI_POP_SPRING, (finished) => {
          "worklet";
          if (finished) {
            runOnJS(firePostSuccessHaptic)();
          }
        }),
      );

      // Fire the select haptic immediately.
      fireSelectHaptic();
    }
  }, [trigger, scale, fireSelectHaptic, firePostSuccessHaptic]);

  // -------------------------------------------------------------------------
  // Animated style
  // -------------------------------------------------------------------------

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  return (
    <Animated.View style={[styles.container, animatedStyle]}>
      {children}
    </Animated.View>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
  },
});
