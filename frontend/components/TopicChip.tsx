/**
 * TopicChip Component
 *
 * A selectable chip for topic filtering.
 * Orange background when selected, dark card background when not.
 * Used in both the feed filter bar and the settings screen.
 */
import React from "react";
import { Pressable, Text, StyleSheet } from "react-native";
import { COLORS, SPACING } from "../lib/constants";

interface TopicChipProps {
  /** Display label for the chip */
  label: string;
  /** Whether this chip is currently selected */
  selected: boolean;
  /** Callback when the chip is pressed */
  onPress: () => void;
}

export default function TopicChip({ label, selected, onPress }: TopicChipProps) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <Text style={[styles.label, selected && styles.labelSelected]}>
        {formatLabel(label)}
      </Text>
    </Pressable>
  );
}

/**
 * Format a topic slug into a readable label.
 * e.g., "climate_solutions" -> "Climate Solutions"
 */
function formatLabel(slug: string): string {
  return slug
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: 20,
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    marginRight: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  chipSelected: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  label: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: "500",
  },
  labelSelected: {
    color: COLORS.textPrimary,
    fontWeight: "600",
  },
});
