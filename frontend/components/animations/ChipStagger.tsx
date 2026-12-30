/**
 * ChipStagger
 *
 * Stagger animation wrapper for recap highlight chips (or any list of
 * child elements). Each child fades in and slides up with a configurable
 * delay between items, creating a cascade reveal effect.
 *
 * Uses Reanimated 3 withTiming + withDelay for sequenced entrance.
 * All animation runs on the UI thread for 60 fps.
 *
 * Usage:
 *   <ChipStagger>
 *     <HighlightChip ... />
 *     <HighlightChip ... />
 *     <HighlightChip ... />
 *   </ChipStagger>
 */
import React, { useEffect } from "react";
import { StyleSheet } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withDelay,
  withTiming,
  Easing,
} from "react-native-reanimated";
import { CHIP_STAGGER_DELAY } from "../../motion/motion";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Vertical offset (px) each chip slides up from during the entrance. */
const SLIDE_DISTANCE = 16;

/** Duration of each individual chip's fade + slide animation (ms). */
const ITEM_DURATION = 320;

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface ChipStaggerProps {
  /** The chip elements to stagger-animate. */
  children: React.ReactNode;
  /** Optional custom delay between chips (ms). Defaults to CHIP_STAGGER_DELAY. */
  staggerDelay?: number;
}

// ---------------------------------------------------------------------------
// Staggered Item (internal)
// ---------------------------------------------------------------------------

interface StaggeredItemProps {
  /** Zero-based index of this item in the list. */
  index: number;
  /** Delay (ms) between each item. */
  delay: number;
  /** The chip to render. */
  children: React.ReactNode;
}

function StaggeredItem({ index, delay, children }: StaggeredItemProps) {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(SLIDE_DISTANCE);

  useEffect(() => {
    const itemDelay = index * delay;

    opacity.value = withDelay(
      itemDelay,
      withTiming(1, {
        duration: ITEM_DURATION,
        easing: Easing.out(Easing.cubic),
      }),
    );

    translateY.value = withDelay(
      itemDelay,
      withTiming(0, {
        duration: ITEM_DURATION,
        easing: Easing.out(Easing.cubic),
      }),
    );
  }, [index, delay, opacity, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Animated.View style={animatedStyle}>
      {children}
    </Animated.View>
  );
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function ChipStagger({
  children,
  staggerDelay = CHIP_STAGGER_DELAY,
}: ChipStaggerProps) {
  // Convert children to an array so we can assign stagger indices.
  const childArray = React.Children.toArray(children);

  return (
    <Animated.View style={styles.container}>
      {childArray.map((child, index) => (
        <StaggeredItem key={index} index={index} delay={staggerDelay}>
          {child}
        </StaggeredItem>
      ))}
    </Animated.View>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  container: {
    // Preserves the natural layout of the wrapped chips.
  },
});
