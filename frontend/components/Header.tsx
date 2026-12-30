/**
 * Header Component
 *
 * Reusable screen header with a title and optional left/right action buttons.
 * Uses the app's dark theme and accent colors.
 */
import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { COLORS, SPACING } from "../lib/constants";

interface HeaderAction {
  /** Label or icon text for the action button */
  label: string;
  /** Callback when the action is pressed */
  onPress: () => void;
}

interface HeaderProps {
  /** The screen title displayed in the center */
  title: string;
  /** Optional left action (e.g., back button) */
  leftAction?: HeaderAction;
  /** Optional right action (e.g., settings icon) */
  rightAction?: HeaderAction;
}

export default function Header({ title, leftAction, rightAction }: HeaderProps) {
  return (
    <View style={styles.container}>
      {/* Left action button */}
      <View style={styles.actionSlot}>
        {leftAction ? (
          <Pressable onPress={leftAction.onPress} style={styles.actionButton}>
            <Text style={styles.actionText} numberOfLines={1}>{leftAction.label}</Text>
          </Pressable>
        ) : null}
      </View>

      {/* Title */}
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>

      {/* Right action button */}
      <View style={styles.actionSlot}>
        {rightAction ? (
          <Pressable onPress={rightAction.onPress} style={styles.actionButton}>
            <Text style={styles.actionText} numberOfLines={1}>{rightAction.label}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    backgroundColor: "transparent",
  },
  actionSlot: {
    minWidth: 70,
    alignItems: "center",
  },
  actionButton: {
    paddingVertical: SPACING.xs,
    paddingHorizontal: SPACING.sm,
  },
  actionText: {
    color: COLORS.accent,
    fontSize: 16,
    fontWeight: "600",
  },
  title: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 18,
    fontWeight: "700",
    textAlign: "center",
  },
});
