/**
 * Welcome Screen
 *
 * First screen for new users. Offers two sign-in options:
 * - "Continue with Google" (full access to AI features)
 * - "Continue as Guest" (feed only, no recap/chat)
 */
import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  Pressable,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { COLORS, SPACING } from "../lib/constants";
import { useAuth } from "../hooks/useAuth";
import ScreenBackground from "../components/ScreenBackground";

export default function WelcomeScreen() {
  const router = useRouter();
  const { user, isGuest, signInWithGoogle, signInAnonymously } = useAuth();
  const [googleLoading, setGoogleLoading] = useState(false);
  const [guestLoading, setGuestLoading] = useState(false);

  const isLoading = googleLoading || guestLoading;

  // Navigate away when auth state changes (handles the case where
  // WebBrowser.openAuthSessionAsync doesn't resolve but the session
  // is established via onAuthStateChange)
  useEffect(() => {
    if (user) {
      if (isGuest) {
        router.replace("/feed");
      } else {
        router.replace("/recap");
      }
    }
  }, [user, isGuest, router]);

  async function handleGoogle() {
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
    } catch {
      // Error handled inside useAuth
    } finally {
      setGoogleLoading(false);
    }
  }

  async function handleGuest() {
    setGuestLoading(true);
    try {
      await signInAnonymously();
    } catch {
      // Error handled inside useAuth
    } finally {
      setGuestLoading(false);
    }
  }

  return (
    <ScreenBackground showGlow>
      <SafeAreaView style={styles.container}>
        {/* Centered branding */}
        <View style={styles.brandArea}>
          <Text style={styles.logo}>GlowFeed</Text>
          <Text style={styles.tagline}>Good news, every day.</Text>
        </View>

        {/* Bottom button area */}
        <View style={styles.buttonArea}>
          {/* Google sign-in */}
          <Pressable
            style={[styles.googleButton, isLoading && styles.disabledButton]}
            onPress={handleGoogle}
            disabled={isLoading}
          >
            {googleLoading ? (
              <ActivityIndicator size="small" color="#1A1A1A" />
            ) : (
              <Text style={styles.googleButtonText}>Continue with Google</Text>
            )}
          </Pressable>

          {/* Guest sign-in */}
          <Pressable
            style={[styles.guestButton, isLoading && styles.disabledButton]}
            onPress={handleGuest}
            disabled={isLoading}
          >
            {guestLoading ? (
              <ActivityIndicator size="small" color={COLORS.textSecondary} />
            ) : (
              <Text style={styles.guestButtonText}>Continue as Guest</Text>
            )}
          </Pressable>

          {/* Helper text */}
          <Text style={styles.helperText}>
            Guests can browse the feed. Sign in to unlock AI recaps and chat.
          </Text>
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
  brandArea: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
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
  },
  buttonArea: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.xl,
  },
  googleButton: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
    marginBottom: SPACING.md,
  },
  googleButtonText: {
    color: "#1A1A1A",
    fontSize: 16,
    fontWeight: "600",
  },
  guestButton: {
    backgroundColor: "transparent",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    paddingVertical: 16,
    alignItems: "center",
    marginBottom: SPACING.md,
  },
  guestButtonText: {
    color: COLORS.textSecondary,
    fontSize: 16,
    fontWeight: "600",
  },
  disabledButton: {
    opacity: 0.5,
  },
  helperText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    textAlign: "center",
    marginTop: SPACING.xs,
  },
});
