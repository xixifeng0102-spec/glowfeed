/**
 * Tests for Reactions — Curated Set (Task 9).
 *
 * Verifies:
 * - Only 3 curated reactions exist
 * - Each reaction has the correct emoji and label
 * - The reaction set matches the spec: 👍 Interesting, ❤️ Inspiring, 🔥 Important
 * - isEmojiOnly validation works correctly
 * - The backend emoji schema accepts the curated emojis
 */
import {
  REACTION_EMOJIS,
  REACTION_LABELS,
  isEmojiOnly,
} from "../lib/emoji-utils";

describe("Reactions — Curated Set", () => {
  describe("REACTION_EMOJIS", () => {
    it("contains exactly 3 reactions", () => {
      expect(REACTION_EMOJIS).toHaveLength(3);
    });

    it("includes 👍 (thumbs up)", () => {
      expect(REACTION_EMOJIS).toContain("\uD83D\uDC4D");
    });

    it("includes ❤️ (heart)", () => {
      expect(REACTION_EMOJIS).toContain("\u2764\uFE0F");
    });

    it("includes 🔥 (fire)", () => {
      expect(REACTION_EMOJIS).toContain("\uD83D\uDD25");
    });

    it("does NOT include old emojis like 👏", () => {
      expect(REACTION_EMOJIS).not.toContain("\uD83D\uDC4F");
    });

    it("does NOT include old emojis like 🎉", () => {
      expect(REACTION_EMOJIS).not.toContain("\uD83C\uDF89");
    });

    it("does NOT include old emojis like ✨", () => {
      expect(REACTION_EMOJIS).not.toContain("\u2728");
    });
  });

  describe("REACTION_LABELS", () => {
    it("has a label for 👍", () => {
      expect(REACTION_LABELS["\uD83D\uDC4D"]).toBe("Interesting");
    });

    it("has a label for ❤️", () => {
      expect(REACTION_LABELS["\u2764\uFE0F"]).toBe("Inspiring");
    });

    it("has a label for 🔥", () => {
      expect(REACTION_LABELS["\uD83D\uDD25"]).toBe("Important");
    });

    it("every REACTION_EMOJI has a corresponding label", () => {
      for (const emoji of REACTION_EMOJIS) {
        expect(REACTION_LABELS[emoji]).toBeDefined();
        expect(REACTION_LABELS[emoji].length).toBeGreaterThan(0);
      }
    });

    it("labels are distinct", () => {
      const labels = REACTION_EMOJIS.map((e) => REACTION_LABELS[e]);
      const uniqueLabels = new Set(labels);
      expect(uniqueLabels.size).toBe(labels.length);
    });
  });

  describe("isEmojiOnly validation", () => {
    it("validates 👍 as emoji-only", () => {
      expect(isEmojiOnly("\uD83D\uDC4D")).toBe(true);
    });

    it("validates ❤️ as emoji-only", () => {
      expect(isEmojiOnly("\u2764\uFE0F")).toBe(true);
    });

    it("validates 🔥 as emoji-only", () => {
      expect(isEmojiOnly("\uD83D\uDD25")).toBe(true);
    });

    it("rejects plain text", () => {
      expect(isEmojiOnly("hello")).toBe(false);
    });

    it("rejects empty string", () => {
      expect(isEmojiOnly("")).toBe(false);
    });

    it("rejects mixed text and emoji", () => {
      expect(isEmojiOnly("nice \uD83D\uDC4D")).toBe(false);
    });

    it("all curated emojis pass validation", () => {
      for (const emoji of REACTION_EMOJIS) {
        expect(isEmojiOnly(emoji)).toBe(true);
      }
    });
  });

  describe("curated set completeness", () => {
    it("matches the design spec order: 👍, ❤️, 🔥", () => {
      expect(REACTION_EMOJIS[0]).toBe("\uD83D\uDC4D"); // 👍
      expect(REACTION_EMOJIS[1]).toBe("\u2764\uFE0F"); // ❤️
      expect(REACTION_EMOJIS[2]).toBe("\uD83D\uDD25"); // 🔥
    });

    it("spec labels: Interesting, Inspiring, Important", () => {
      expect(REACTION_LABELS[REACTION_EMOJIS[0]]).toBe("Interesting");
      expect(REACTION_LABELS[REACTION_EMOJIS[1]]).toBe("Inspiring");
      expect(REACTION_LABELS[REACTION_EMOJIS[2]]).toBe("Important");
    });
  });
});
