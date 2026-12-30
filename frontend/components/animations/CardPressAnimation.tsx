/**
 * CardPressAnimation
 *
 * Wraps any child in a press micro-interaction that scales the element down
 * slightly on press-in and springs back to 1.0 on press-out. An optional
 * orange edge glow (subtle shadow/border colour change) enhances the effect.
 *
 * Animation runs entirely on the UI thread via Reanimated 3 for 60 fps.
 *
 * Haptics:
 *   - Press-in: Haptics.impactAsync(ImpactFeedbackStyle.Light)
 *
 * Usage:
 *   <CardPressAnimation onPress={() => openStory(story.id)}>
 *     <StoryCard story={story} />
 *   </CardPressAnimation>
 */
import React, { useCallback } from "react";
import { StyleSheet } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  runOnJS,
} from "react-native-reanimated";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import * as Haptics from "expo-haptics";
import { CARD_PRESS_SPRING } from "../../motion/motion";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Scale target when the card is pressed down. */
const PRESSED_SCALE = 0.985;

/** Accent colour used for the subtle edge glow on press. */
const ACCENT_GLOW = "rgba(255, 122, 0, 0.35)";
const TRANSPARENT = "rgba(255, 122, 0, 0)";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface CardPressAnimationProps {
  /** Called when the user completes a tap on the card. */
  onPress: () => void;
  /** The content to wrap with the press animation. */
  children: React.ReactNode;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function CardPressAnimation({
  onPress,
  children,
}: CardPressAnimationProps) {
  const scale = useSharedValue(1);
  const glowOpacity = useSharedValue(0);

  // -------------------------------------------------------------------------
  // Haptic helper
  // -------------------------------------------------------------------------

  const fireHapticLight = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  // -------------------------------------------------------------------------
  // Gesture
  // -------------------------------------------------------------------------

  const tapGesture = Gesture.Tap()
    .onBegin(() => {
      "worklet";
      // Scale down and show glow on press start.
      scale.value = withSpring(PRESSED_SCALE, CARD_PRESS_SPRING);
      glowOpacity.value = withSpring(1, CARD_PRESS_SPRING);
      runOnJS(fireHapticLight)();
    })
    .onFinalize(() => {
      "worklet";
      // Spring back to resting state on release or cancel.
      scale.value = withSpring(1, CARD_PRESS_SPRING);
      glowOpacity.value = withSpring(0, CARD_PRESS_SPRING);
    })
    .onEnd(() => {
      "worklet";
      // Trigger the press callback on successful tap.
      runOnJS(onPress)();
    });

  // -------------------------------------------------------------------------
  // Animated styles
  // -------------------------------------------------------------------------

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const glowStyle = useAnimatedStyle(() => {
    // Interpolate between transparent and accent-tinted shadow colour.
    const shadowColor =
      glowOpacity.value > 0.5 ? ACCENT_GLOW : TRANSPARENT;

    return {
      shadowColor,
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: glowOpacity.value,
      shadowRadius: 12,
      // Android elevation approximation
      elevation: glowOpacity.value > 0.5 ? 4 : 0,
    };
  });

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  return (
    <GestureDetector gesture={tapGesture}>
      <Animated.View style={[styles.container, animatedStyle, glowStyle]}>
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
    // Ensures the wrapper does not interfere with child layout.
  },
});
