/**
 * Daily Brief Screen (formerly Recap)
 *
 * Minimal, newsroom-style opening screen. Shows "Today" header
 * with 3 factual headlines from the feed, plus a subtle "Swipe up"
 * prompt to navigate to the full feed.
 *
 * Replaces the old "Welcome back" greeting / AI motivation vibe
 * with a calm, content-first experience.
 */
import React, { useCallback, useEffect } from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { COLORS, SPACING, FONTS } from "../lib/constants";
import { useAuth } from "../hooks/useAuth";
import { useDailyBrief } from "../hooks/useDailyBrief";
import RefreshSpinner from "../components/RefreshSpinner";
import SwipeUpTransition from "../components/gestures/SwipeUpTransition";
import StaggeredHeadlines from "../components/animations/StaggeredHeadlines";

export default function DailyBriefScreen() {
  const router = useRouter();
  const { isGuest } = useAuth();
  const { headlines, loading, error, refresh } = useDailyBrief();

  // Guests cannot access this screen — redirect to feed
  useEffect(() => {
    if (isGuest) {
      router.replace("/feed");
    }
  }, [isGuest, router]);

  const goToFeed = useCallback(() => {
    router.push("/feed");
  }, [router]);

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <SwipeUpTransition onCommit={goToFeed}>
        <View style={styles.content}>
          {/* "Today" header — not a greeting */}
          <Text style={styles.todayHeader}>Today</Text>

          {/* Loading state */}
          {loading ? <RefreshSpinner /> : null}

          {/* Error state */}
          {error ? (
            <View style={styles.errorContainer}>
              <Text style={styles.errorText}>{error}</Text>
              <Pressable style={styles.retryButton} onPress={refresh}>
                <Text style={styles.retryText}>Try Again</Text>
              </Pressable>
            </View>
          ) : null}

          {/* 3 factual headlines with staggered reveal animation */}
          {!loading && !error ? (
            <StaggeredHeadlines headlines={headlines} />
          ) : null}

          {/* Spacer pushes "Swipe up" to bottom */}
          <View style={styles.spacer} />

          {/* "Swipe up" footer prompt */}
          <Text style={styles.swipeUpText}>Swipe up</Text>
        </View>
      </SwipeUpTransition>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    flex: 1,
    paddingHorizontal: SPACING.lg,
  },
  todayHeader: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontFamily: FONTS.regular,
    opacity: 0.6,
    marginTop: SPACING.xl * 2,
    marginBottom: SPACING.xl,
  },
  errorContainer: {
    alignItems: "center",
    paddingVertical: SPACING.xl,
  },
  errorText: {
    color: COLORS.error,
    fontSize: 14,
    fontFamily: FONTS.regular,
    textAlign: "center",
    marginBottom: SPACING.md,
  },
  retryButton: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.accent,
    borderRadius: 12,
  },
  retryText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontFamily: FONTS.semiBold,
    fontWeight: "600",
  },
  spacer: {
    flex: 1,
  },
  swipeUpText: {
    color: COLORS.textPrimary,
    fontSize: 12,
    fontFamily: FONTS.regular,
    opacity: 0.4,
    textAlign: "center",
    paddingBottom: SPACING.xl,
  },
});
