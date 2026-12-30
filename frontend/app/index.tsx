/**
 * Splash / Index Screen
 *
 * The entry point of the app. Shows the GlowFeed branding while
 * authentication initializes. Routes to:
 * - /welcome — if no session (first launch or signed out)
 * - /feed — if signed in as guest (skip recap)
 * - /recap — if signed in with Google (full experience)
 */
import React, { useEffect } from "react";
import { View, Text, ActivityIndicator, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { COLORS, SPACING, RECAP_AWAY_THRESHOLD_MS } from "../lib/constants";
import { useAuth } from "../hooks/useAuth";
import { BG_TIMESTAMP_KEY } from "../hooks/useRecapTrigger";
import ScreenBackground from "../components/ScreenBackground";

export default function SplashScreen() {
  const router = useRouter();
  const { isReady, error, user, isGuest } = useAuth();

  // 3-way routing once auth check is complete
  // Cold start: if the app was killed while backgrounded for >= threshold,
  // route to recap instead of normal flow.
  useEffect(() => {
    if (isReady) {
      const timer = setTimeout(async () => {
        // Check for a stored background timestamp (cold start recap trigger)
        const stored = await AsyncStorage.getItem(BG_TIMESTAMP_KEY);
        if (stored) {
          await AsyncStorage.removeItem(BG_TIMESTAMP_KEY);
          const elapsed = Date.now() - Number(stored);

          if (elapsed >= RECAP_AWAY_THRESHOLD_MS && user) {
            console.log("[Splash] cold start recap trigger after %dms", elapsed);
            router.replace("/recap");
            return;
          }
        }

        // Normal 3-way routing
        if (!user) {
          // No session — send to welcome screen
          router.replace("/welcome");
        } else if (isGuest) {
          // Guest — skip recap, go straight to feed
          router.replace("/feed");
        } else {
          // Google user — recap-first experience
          router.replace("/recap");
        }
      }, 800);

      return () => clearTimeout(timer);
    }
  }, [isReady, user, isGuest, router]);

  return (
    <ScreenBackground showGlow>
      <SafeAreaView style={styles.container}>
        <View style={styles.content}>
          {/* App logo / brand name */}
          <Text style={styles.logo}>GlowFeed</Text>
          <Text style={styles.tagline}>Good news, every day.</Text>

          {/* Loading indicator */}
          <ActivityIndicator
            size="large"
            color={COLORS.accent}
            style={styles.spinner}
          />

          {/* Show error if auth failed */}
          {error ? (
            <Text style={styles.error}>{error}</Text>
          ) : null}
        </View>
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: SPACING.lg,
  },
  logo: {
    color: COLORS.accent,
    fontSize: 42,
    fontWeight: "800",
    letterSpacing: -1,
    marginBottom: SPACING.sm,
  },
  tagline: {
    color: COLORS.textSecondary,
    fontSize: 16,
    fontWeight: "400",
    marginBottom: SPACING.xl,
  },
  spinner: {
    marginTop: SPACING.lg,
  },
  error: {
    color: COLORS.error,
    fontSize: 14,
    textAlign: "center",
    marginTop: SPACING.md,
  },
});
