/**
 * ChatBubble Component
 *
 * Renders a single chat message as a bubble.
 * User messages are orange and aligned right.
 * Assistant messages use the card background and are aligned left.
 */
import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { COLORS, SPACING } from "../lib/constants";
import type { ChatMessage } from "../types";

interface ChatBubbleProps {
  /** The chat message to render */
  message: ChatMessage;
}

export default function ChatBubble({ message }: ChatBubbleProps) {
  const isUser = message.role === "user";

  return (
    <View
      style={[
        styles.row,
        isUser ? styles.rowUser : styles.rowAssistant,
      ]}
    >
      <View
        style={[
          styles.bubble,
          isUser ? styles.bubbleUser : styles.bubbleAssistant,
        ]}
      >
        <Text
          style={[
            styles.text,
            isUser ? styles.textUser : styles.textAssistant,
          ]}
        >
          {message.content}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    marginBottom: SPACING.sm,
    paddingHorizontal: SPACING.md,
  },
  rowUser: {
    justifyContent: "flex-end",
  },
  rowAssistant: {
    justifyContent: "flex-start",
  },
  bubble: {
    maxWidth: "80%",
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
    borderRadius: 18,
  },
  bubbleUser: {
    backgroundColor: COLORS.accent,
    borderBottomRightRadius: 4,
  },
  bubbleAssistant: {
    backgroundColor: COLORS.cardBg,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  text: {
    fontSize: 15,
    lineHeight: 21,
  },
  textUser: {
    color: COLORS.textPrimary,
  },
  textAssistant: {
    color: COLORS.textPrimary,
  },
});
