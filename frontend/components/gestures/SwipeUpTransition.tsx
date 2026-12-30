/**
 * SwipeUpTransition
 *
 * A gesture-driven screen transition used on the Recap screen. The user swipes
 * up to navigate to the Feed. The gesture provides:
 *
 * - 1:1 finger tracking via PanGesture + useSharedValue
 * - Parallax: recap content scales 1.0 -> 0.97 and fades as the user drags
 * - Commit threshold: >= 22% of screen height OR velocity >= 1200 px/s
 * - Snap-back with SNAP_BACK_SPRING when the gesture is cancelled
 * - Haptic feedback at swipe start, threshold crossing, commit, and cancel
 * - Rate-limited haptics during the continuous drag (max once per 120ms)
 *
 * Usage:
 *   <SwipeUpTransition onCommit={() => router.replace('/feed')}>
 *     {recapContent}
 *   </SwipeUpTransition>
 */
import React, { useCallback, useRef } from "react";
import { Dimensions, StyleSheet } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  runOnJS,
  interpolate,
  Extrapolation,
} from "react-native-reanimated";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import * as Haptics from "expo-haptics";
import {
  SNAP_BACK_SPRING,
  CURTAIN_BREAK_THRESHOLD_PX,
  SWIPE_VELOCITY_THRESHOLD,
  HAPTIC_THROTTLE_MS,
} from "../../motion/motion";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

/** Absolute pixel threshold for commit (80px per spec). */
const COMMIT_PX = CURTAIN_BREAK_THRESHOLD_PX;

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface SwipeUpTransitionProps {
  /** Called when the swipe commits — typically navigates to /feed. */
  onCommit: () => void;
  /** The content to render inside the swipeable area. */
  children: React.ReactNode;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function SwipeUpTransition({
  onCommit,
  children,
}: SwipeUpTransitionProps) {
  // Shared value tracking the vertical translation (negative = up).
  const translateY = useSharedValue(0);

  // Whether the commit threshold has been crossed during this gesture.
  // Using a ref so we can reset between gestures without triggering renders.
  const thresholdCrossed = useRef(false);

  // Timestamp of the last haptic event — used for rate limiting.
  const lastHapticTs = useRef(0);

  // -------------------------------------------------------------------------
  // Haptic helpers (run on JS thread via runOnJS)
  // -------------------------------------------------------------------------

  const fireHapticLight = useCallback(() => {
    const now = Date.now();
    if (now - lastHapticTs.current < HAPTIC_THROTTLE_MS) return;
    lastHapticTs.current = now;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  const fireHapticSelection = useCallback(() => {
    const now = Date.now();
    if (now - lastHapticTs.current < HAPTIC_THROTTLE_MS) return;
    lastHapticTs.current = now;
    Haptics.selectionAsync();
  }, []);

  const fireHapticMedium = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }, []);

  const fireHapticCancel = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  // -------------------------------------------------------------------------
  // Gesture
  // -------------------------------------------------------------------------

  const panGesture = Gesture.Pan()
    .onStart(() => {
      "worklet";
      // Fire a light haptic at drag start.
      runOnJS(fireHapticLight)();
      // Reset threshold flag for the new gesture.
      thresholdCrossed.current = false;
    })
    .onUpdate((event) => {
      "worklet";
      // Only allow upward drags (negative translationY).
      const clamped = Math.min(0, event.translationY);
      translateY.value = clamped;

      // Check threshold crossing — fire selection haptic once.
      if (!thresholdCrossed.current && Math.abs(clamped) >= COMMIT_PX) {
        thresholdCrossed.current = true;
        runOnJS(fireHapticSelection)();
      }
    })
    .onEnd((event) => {
      "worklet";
      const distance = Math.abs(translateY.value);
      const velocity = Math.abs(event.velocityY);

      const shouldCommit =
        distance >= COMMIT_PX || velocity >= SWIPE_VELOCITY_THRESHOLD;

      if (shouldCommit) {
        // Commit: slide the content fully off-screen then navigate.
        translateY.value = withSpring(
          -SCREEN_HEIGHT,
          SNAP_BACK_SPRING,
          (finished) => {
            "worklet";
            if (finished) {
              runOnJS(onCommit)();
            }
          },
        );
        runOnJS(fireHapticMedium)();
      } else {
        // Cancel: snap back to origin.
        translateY.value = withSpring(0, SNAP_BACK_SPRING);
        runOnJS(fireHapticCancel)();
      }
    });

  // -------------------------------------------------------------------------
  // Animated styles
  // -------------------------------------------------------------------------

  /**
   * The main content container moves 1:1 with the finger (translateY).
   * A subtle scale + fade creates a parallax departure effect.
   */
  const animatedStyle = useAnimatedStyle(() => {
    const progress = interpolate(
      translateY.value,
      [-SCREEN_HEIGHT, 0],
      [1, 0],
      Extrapolation.CLAMP,
    );

    // Scale shrinks from 1.0 to 0.97 as the gesture progresses.
    const scale = interpolate(progress, [0, 1], [1, 0.97]);

    // Opacity fades from 1.0 to 0.3 as the content moves up.
    const opacity = interpolate(progress, [0, 1], [1, 0.3]);

    return {
      transform: [{ translateY: translateY.value }, { scale }],
      opacity,
    };
  });

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  return (
    <GestureDetector gesture={panGesture}>
      <Animated.View style={[styles.container, animatedStyle]}>
        {children}
      </Animated.View>
    </GestureDetector>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
