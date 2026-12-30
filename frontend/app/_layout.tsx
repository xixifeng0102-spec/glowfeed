/**
 * Root Layout
 *
 * The root layout wraps the entire app with:
 * - Inter font loading (via @expo-google-fonts/inter)
 * - GestureHandlerRootView (required for react-native-gesture-handler)
 * - StatusBar set to light text (for dark backgrounds)
 * - Stack navigator for screen transitions
 *
 * expo-router uses file-based routing; each file in app/ is a route.
 */
import React from "react";
import { View, ActivityIndicator, StyleSheet } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  useFonts,
  Inter_400Regular,
  Inter_600SemiBold,
} from "@expo-google-fonts/inter";
import { COLORS } from "../lib/constants";
import { useRecapTrigger } from "../hooks/useRecapTrigger";

export default function RootLayout() {
  // Redirect to recap when returning from background after threshold
  useRecapTrigger();

  // Load Inter font weights used across the app
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_600SemiBold,
  });

  // Show a minimal loading indicator while fonts load
  if (!fontsLoaded) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.accent} />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={styles.root}>
      {/* Light status bar text on dark background */}
      <StatusBar style="light" />

      {/* Stack navigator — screens are defined by files in app/ */}
      <Stack
        screenOptions={{
          // Hide the default header — we use our own Header component
          headerShown: false,
          // Dark background for transitions (continuous, no flash)
          contentStyle: { backgroundColor: COLORS.background },
          // Default: smooth slide from right
          animation: "slide_from_right",
        }}
      >
        {/* Feed uses slide_from_bottom for the "curtain break" effect
            when swiping up from the Daily Brief screen */}
        <Stack.Screen
          name="feed"
          options={{ animation: "slide_from_bottom" }}
        />
      </Stack>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: "center",
    justifyContent: "center",
  },
});
