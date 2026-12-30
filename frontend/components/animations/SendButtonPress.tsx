/**
 * SendButtonPress
 *
 * Chat send button press animation. Wraps the send button in a Tap gesture
 * that scales the element to 0.96 on press-in and springs back on release.
 *
 * This is intentionally simpler than CardPressAnimation — it only scales,
 * with no glow effect — to keep the chat input area clean.
 *
 * Haptics:
 *   - Press-in: Haptics.impactAsync(ImpactFeedbackStyle.Light)
 *
 * Usage:
 *   <SendButtonPress onPress={handleSend}>
 *     <View style={styles.sendButton}>
 *       <Text>Send</Text>
 *     </View>
 *   </SendButtonPress>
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

/** Scale target when the send button is pressed. */
const PRESSED_SCALE = 0.96;

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface SendButtonPressProps {
  /** Called when the user completes a tap. */
  onPress: () => void;
  /** Whether the button is disabled (prevents gesture recognition). */
  disabled?: boolean;
  /** The button content to wrap. */
  children: React.ReactNode;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function SendButtonPress({
  onPress,
  disabled = false,
  children,
}: SendButtonPressProps) {
  const scale = useSharedValue(1);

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
    .enabled(!disabled)
    .onBegin(() => {
      "worklet";
      scale.value = withSpring(PRESSED_SCALE, CARD_PRESS_SPRING);
      runOnJS(fireHapticLight)();
    })
    .onFinalize(() => {
      "worklet";
      scale.value = withSpring(1, CARD_PRESS_SPRING);
    })
    .onEnd(() => {
      "worklet";
      runOnJS(onPress)();
    });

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
    <GestureDetector gesture={tapGesture}>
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
    // Preserves the natural layout of the wrapped button.
  },
});
