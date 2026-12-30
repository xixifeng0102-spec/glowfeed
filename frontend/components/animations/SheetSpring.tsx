/**
 * SheetSpring
 *
 * A spring-animated bottom sheet overlay for the EmojiPicker and other
 * modal-like content. When `visible` becomes true, the sheet springs up
 * from below the screen while a semi-transparent backdrop fades in.
 *
 * The sheet uses SHEET_SPRING for the entrance and exit transitions.
 * All animation runs on the UI thread for 60 fps performance.
 *
 * Haptics:
 *   - Sheet opens: Haptics.impactAsync(ImpactFeedbackStyle.Light)
 *
 * Usage:
 *   <SheetSpring visible={pickerVisible} onClose={() => setPickerVisible(false)}>
 *     <EmojiGrid ... />
 *   </SheetSpring>
 */
import React, { useEffect, useCallback } from "react";
import { Dimensions, Pressable, StyleSheet } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  interpolate,
  Extrapolation,
  runOnJS,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { SHEET_SPRING } from "../../motion/motion";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

/** How far off-screen the sheet starts (fully hidden). */
const HIDDEN_TRANSLATE_Y = SCREEN_HEIGHT;

/** Backdrop target opacity when the sheet is visible. */
const BACKDROP_OPACITY = 0.5;

/** Duration for the backdrop fade animation (ms). */
const BACKDROP_FADE_MS = 250;

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface SheetSpringProps {
  /** Whether the sheet is currently visible. */
  visible: boolean;
  /** Called when the user taps the backdrop to dismiss. */
  onClose: () => void;
  /** The content to render inside the sheet. */
  children: React.ReactNode;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function SheetSpring({
  visible,
  onClose,
  children,
}: SheetSpringProps) {
  // Shared value: 0 = hidden (translated off-screen), 1 = fully visible.
  const progress = useSharedValue(0);

  // -------------------------------------------------------------------------
  // Haptic helper
  // -------------------------------------------------------------------------

  const fireOpenHaptic = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  // -------------------------------------------------------------------------
  // React to visibility changes
  // -------------------------------------------------------------------------

  useEffect(() => {
    if (visible) {
      progress.value = withSpring(1, SHEET_SPRING);
      fireOpenHaptic();
    } else {
      progress.value = withSpring(0, SHEET_SPRING);
    }
  }, [visible, progress, fireOpenHaptic]);

  // -------------------------------------------------------------------------
  // Animated styles
  // -------------------------------------------------------------------------

  /** Backdrop fades from transparent to black 50%. */
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: withTiming(visible ? BACKDROP_OPACITY : 0, {
      duration: BACKDROP_FADE_MS,
    }),
    // pointerEvents cannot be animated — handled by the wrapper.
  }));

  /** Sheet translates from off-screen to its natural position. */
  const sheetStyle = useAnimatedStyle(() => {
    const translateY = interpolate(
      progress.value,
      [0, 1],
      [HIDDEN_TRANSLATE_Y, 0],
      Extrapolation.CLAMP,
    );

    return {
      transform: [{ translateY }],
    };
  });

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  // When not visible, we still render but with pointerEvents="none" so the
  // component stays mounted and can animate out smoothly.
  return (
    <>
      {/* Backdrop */}
      <Animated.View
        style={[styles.backdrop, backdropStyle]}
        pointerEvents={visible ? "auto" : "none"}
      >
        <Pressable style={styles.backdropPress} onPress={onClose} />
      </Animated.View>

      {/* Sheet */}
      <Animated.View
        style={[styles.sheet, sheetStyle]}
        pointerEvents={visible ? "auto" : "none"}
      >
        {children}
      </Animated.View>
    </>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#000",
    zIndex: 100,
  },
  backdropPress: {
    flex: 1,
  },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#1C1C1E",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 16,
    paddingBottom: 48, // Extra padding for home indicator
    paddingHorizontal: 24,
    zIndex: 101,
  },
});
