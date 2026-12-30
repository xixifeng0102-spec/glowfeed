/**
 * Emoji Utilities
 *
 * Helper functions for validating and working with emoji input.
 */

// Regex that matches one or more emoji characters (and nothing else).
// Covers most common emoji ranges including modifiers and ZWJ sequences.
const EMOJI_ONLY_REGEX =
  /^(?:\p{Emoji_Presentation}|\p{Emoji}\uFE0F|\p{Emoji_Modifier_Base}\p{Emoji_Modifier}?|\p{Emoji}(?:\u200D\p{Emoji})*)+$/u;

/**
 * Check if a string contains ONLY emoji characters (no text, no spaces).
 * Used to validate emoji reactions before sending to the backend.
 *
 * @param text - The string to validate
 * @returns true if the string is purely emoji, false otherwise
 *
 * @example
 * isEmojiOnly("🔥")    // true
 * isEmojiOnly("🔥🎉")  // true
 * isEmojiOnly("hi 🔥") // false
 * isEmojiOnly("")       // false
 */
export function isEmojiOnly(text: string): boolean {
  if (!text || text.trim().length === 0) {
    return false;
  }
  return EMOJI_ONLY_REGEX.test(text.trim());
}

/**
 * Curated reaction set — fewer, more intentional.
 * News product, not social media. Less is more.
 */
export const REACTION_EMOJIS = [
  "\uD83D\uDC4D", // 👍
  "\u2764\uFE0F", // ❤️
  "\uD83D\uDD25", // 🔥
] as const;

/**
 * Human-readable labels for each curated reaction.
 * Displayed below the emoji in the picker and reaction bar.
 */
export const REACTION_LABELS: Record<string, string> = {
  "\uD83D\uDC4D": "Interesting",
  "\u2764\uFE0F": "Inspiring",
  "\uD83D\uDD25": "Important",
};
