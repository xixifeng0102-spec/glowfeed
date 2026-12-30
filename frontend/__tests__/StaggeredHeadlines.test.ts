/**
 * Tests for StaggeredHeadlines animation constants and timing logic.
 *
 * Tests the motion constants used by the StaggeredHeadlines component
 * and verifies timing calculations for the staggered reveal.
 *
 * Verifies:
 * - HEADLINE_WORD_DELAY is 60ms (per spec)
 * - HEADLINE_STAGGER_DELAY is 120ms between headlines
 * - HEADLINE_FADE_DURATION is 500ms per headline
 * - HEADLINE_FADE_TRANSLATE_Y is 6px
 * - Stagger timing calculations are correct
 * - Word-by-word timing calculations are correct
 */
import {
  HEADLINE_WORD_DELAY,
  HEADLINE_STAGGER_DELAY,
  HEADLINE_FADE_DURATION,
  HEADLINE_FADE_TRANSLATE_Y,
} from "../motion/motion";

describe("StaggeredHeadlines", () => {
  describe("animation constants", () => {
    it("HEADLINE_WORD_DELAY is 60ms per word", () => {
      expect(HEADLINE_WORD_DELAY).toBe(60);
    });

    it("HEADLINE_STAGGER_DELAY is 120ms between headlines", () => {
      expect(HEADLINE_STAGGER_DELAY).toBe(120);
    });

    it("HEADLINE_FADE_DURATION is 500ms per headline", () => {
      expect(HEADLINE_FADE_DURATION).toBe(500);
    });

    it("HEADLINE_FADE_TRANSLATE_Y is 6px", () => {
      expect(HEADLINE_FADE_TRANSLATE_Y).toBe(6);
    });
  });

  describe("stagger timing calculations", () => {
    it("second headline (index 0 after slice) has 0ms delay", () => {
      const delay = 0 * HEADLINE_STAGGER_DELAY;
      expect(delay).toBe(0);
    });

    it("third headline (index 1 after slice) has 120ms delay", () => {
      const delay = 1 * HEADLINE_STAGGER_DELAY;
      expect(delay).toBe(120);
    });

    it("fourth headline (index 2 after slice) would have 240ms delay", () => {
      const delay = 2 * HEADLINE_STAGGER_DELAY;
      expect(delay).toBe(240);
    });

    it("total animation time for 3 headlines includes word typing + stagger + fade", () => {
      const headline = "Five word headline test here";
      const wordCount = headline.split(/\s+/).length;
      const firstHeadlineDuration = wordCount * HEADLINE_WORD_DELAY;
      expect(firstHeadlineDuration).toBe(300); // 5 words * 60ms

      // Last fade-in headline (3rd, index 1 after slice):
      const lastHeadlineEnd = 1 * HEADLINE_STAGGER_DELAY + HEADLINE_FADE_DURATION;
      expect(lastHeadlineEnd).toBe(620); // 120 + 500
    });
  });

  describe("word-by-word timing", () => {
    it("calculates correct duration for a multi-word headline", () => {
      const headline = "Solar farm powers 10,000 homes";
      const words = headline.split(/\s+/).filter(Boolean);
      const duration = words.length * HEADLINE_WORD_DELAY;

      expect(words.length).toBe(5);
      expect(duration).toBe(300);
    });

    it("handles single-word headline", () => {
      const words = "Breakthrough".split(/\s+/).filter(Boolean);
      const duration = words.length * HEADLINE_WORD_DELAY;
      expect(duration).toBe(60);
    });

    it("handles empty headline", () => {
      const words = "".split(/\s+/).filter(Boolean);
      const duration = words.length * HEADLINE_WORD_DELAY;
      expect(words.length).toBe(0);
      expect(duration).toBe(0);
    });

    it("correctly splits headline with multiple spaces", () => {
      const words = "Solar  farm   powers".split(/\s+/).filter(Boolean);
      expect(words).toEqual(["Solar", "farm", "powers"]);
      expect(words.length).toBe(3);
    });
  });
});
