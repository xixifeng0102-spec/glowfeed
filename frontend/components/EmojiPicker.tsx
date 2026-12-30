/**
 * EmojiPicker Component
 *
 * A bottom-sheet style picker for the 3 curated reactions:
 * 👍 Interesting · ❤️ Inspiring · 🔥 Important
 *
 * Designed for a news product — fewer, more intentional reactions.
 */
import React from "react";
import { View, Text, Pressable, StyleSheet, Modal } from "react-native";
import { COLORS, FONTS, SPACING } from "../lib/constants";
import { REACTION_EMOJIS, REACTION_LABELS } from "../lib/emoji-utils";

interface EmojiPickerProps {
  /** Whether the picker is visible */
  visible: boolean;
  /** Called when the user selects an emoji */
  onSelect: (emoji: string) => void;
  /** Called when the user dismisses the picker */
  onClose: () => void;
  /** Optional: current emoji counts to show reaction totals */
  emojiCounts?: Record<string, number>;
}

export default function EmojiPicker({
  visible,
  onSelect,
  onClose,
  emojiCounts,
}: EmojiPickerProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      {/* Backdrop — tap to dismiss */}
      <Pressable style={styles.backdrop} onPress={onClose}>
        {/* Prevent taps on the sheet from closing it */}
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          {/* Handle bar */}
          <View style={styles.handleBar} />

          <Text style={styles.title}>React to this story</Text>

          {/* Curated reaction buttons */}
          <View style={styles.reactionRow}>
            {REACTION_EMOJIS.map((emoji) => {
              const count = emojiCounts?.[emoji] ?? 0;
              const label = REACTION_LABELS[emoji] ?? "";

              return (
                <Pressable
                  key={emoji}
                  onPress={() => onSelect(emoji)}
                  style={styles.reactionButton}
                >
                  <Text style={styles.emoji}>{emoji}</Text>
                  <Text style={styles.label}>{label}</Text>
                  {count > 0 ? (
                    <Text style={styles.count}>{count}</Text>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: COLORS.cardBg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.xl + 16,
    paddingTop: SPACING.md,
  },
  handleBar: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.cardBorder,
    alignSelf: "center",
    marginBottom: SPACING.md,
  },
  title: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: "600",
    fontFamily: FONTS.semiBold,
    textAlign: "center",
    marginBottom: SPACING.lg,
  },
  reactionRow: {
    flexDirection: "row",
    justifyContent: "space-evenly",
    paddingVertical: SPACING.md,
  },
  reactionButton: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
  },
  emoji: {
    fontSize: 40,
    marginBottom: SPACING.sm,
  },
  label: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontFamily: FONTS.regular,
    marginBottom: SPACING.xs,
  },
  count: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: "500",
  },
});
