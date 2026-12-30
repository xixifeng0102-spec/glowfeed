/**
 * PullToRefreshGesture
 *
 * Enhanced pull-to-refresh wrapper that adds haptic feedback when the user
 * pulls past the refresh threshold. This component wraps its children and
 * provides a standard RefreshControl with an additional haptic signal.
 *
 * The haptic fires exactly once per pull gesture when the threshold is crossed,
 * using rate-limiting to avoid duplicate events during fast scrolling.
 *
 * Haptics:
 *   - Pull threshold crossed: Haptics.selectionAsync()
 *
 * Usage:
 *   <PullToRefreshGesture onRefresh={refresh} refreshing={isRefreshing}>
 *     <FlatList ... />
 *   </PullToRefreshGesture>
 *
 * Note: This component exposes the RefreshControl-compatible props so it can
 * be used as a drop-in enhancement. The children should be a scrollable view
 * (ScrollView, FlatList, etc.) that accepts a `refreshControl` prop — or the
 * parent can extract `refreshControlProps` to pass manually.
 */
import React, { useCallback, useRef } from "react";
import { RefreshControl, ScrollView, StyleSheet } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedScrollHandler,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { HAPTIC_THROTTLE_MS } from "../../motion/motion";
import { COLORS } from "../../lib/constants";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/**
 * The scroll offset (in points, negative = pull-down) at which the haptic
 * fires. This approximates the system RefreshControl threshold.
 */
const HAPTIC_PULL_THRESHOLD = -70;

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface PullToRefreshGestureProps {
  /** Called when the user completes a pull-to-refresh gesture. */
  onRefresh: () => void;
  /** Whether a refresh is currently in progress. */
  refreshing: boolean;
  /** Content to render inside the scrollable area. */
  children: React.ReactNode;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function PullToRefreshGesture({
  onRefresh,
  refreshing,
  children,
}: PullToRefreshGestureProps) {
  // Track whether the haptic has already fired for this pull gesture.
  const hasFiredHaptic = useRef(false);

  // Rate-limiting timestamp.
  const lastHapticTs = useRef(0);

  // Shared value for scroll offset (negative when over-scrolled).
  const scrollY = useSharedValue(0);

  // -------------------------------------------------------------------------
  // Haptic helper
  // -------------------------------------------------------------------------

  const fireSelectionHaptic = useCallback(() => {
    const now = Date.now();
    if (now - lastHapticTs.current < HAPTIC_THROTTLE_MS) return;
    lastHapticTs.current = now;
    Haptics.selectionAsync();
  }, []);

  // -------------------------------------------------------------------------
  // Scroll handler — detects when the pull threshold is crossed
  // -------------------------------------------------------------------------

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      "worklet";
      scrollY.value = event.contentOffset.y;
    },
  });

  // -------------------------------------------------------------------------
  // onScroll JS callback for threshold detection
  // We use the native onScroll for simplicity since the haptic must run on JS.
  // -------------------------------------------------------------------------

  const handleScroll = useCallback(
    (event: { nativeEvent: { contentOffset: { y: number } } }) => {
      const offsetY = event.nativeEvent.contentOffset.y;

      if (offsetY <= HAPTIC_PULL_THRESHOLD && !hasFiredHaptic.current) {
        hasFiredHaptic.current = true;
        fireSelectionHaptic();
      }

      // Reset once the user scrolls back past the threshold.
      if (offsetY > HAPTIC_PULL_THRESHOLD) {
        hasFiredHaptic.current = false;
      }
    },
    [fireSelectionHaptic],
  );

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  return (
    <Animated.ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      scrollEventThrottle={16}
      onScroll={handleScroll}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={COLORS.accent}
        />
      }
    >
      {children}
    </Animated.ScrollView>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
  },
});
