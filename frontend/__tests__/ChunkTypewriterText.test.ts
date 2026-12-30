/**
 * Tests for ChunkTypewriterText component logic.
 *
 * Tests the exported helper functions (getChunkSize, getDelay)
 * and verifies the typing behavior through the hook logic.
 *
 * Verifies:
 * - getChunkSize returns values between 2 and 4
 * - getDelay applies correct punctuation pauses
 * - getDelay adds jitter within ±18ms range
 * - getDelay never returns below 10ms
 * - Comma/period pause is ~140ms above base
 * - Colon pause is ~180ms above base
 * - Em dash pause is ~160ms above base
 * - Regular characters use base delay
 */
import { getChunkSize, getDelay } from "../lib/typewriter";

describe("ChunkTypewriterText", () => {
  describe("getChunkSize", () => {
    it("returns a number between 2 and 4 (inclusive)", () => {
      // Run many times to ensure random distribution stays in range
      for (let i = 0; i < 100; i++) {
        const size = getChunkSize();
        expect(size).toBeGreaterThanOrEqual(2);
        expect(size).toBeLessThanOrEqual(4);
      }
    });

    it("returns an integer", () => {
      for (let i = 0; i < 50; i++) {
        const size = getChunkSize();
        expect(Number.isInteger(size)).toBe(true);
      }
    });
  });

  describe("getDelay", () => {
    // Base delay is 45ms, jitter is ±18ms, so range is [27, 63]
    const BASE = 45;
    const JITTER = 18;

    it("returns base delay + jitter for regular characters", () => {
      for (let i = 0; i < 50; i++) {
        const delay = getDelay("abc");
        expect(delay).toBeGreaterThanOrEqual(BASE - JITTER);
        expect(delay).toBeLessThanOrEqual(BASE + JITTER);
      }
    });

    it("adds ~140ms pause after comma", () => {
      for (let i = 0; i < 50; i++) {
        const delay = getDelay("abc,");
        // Base (45) + comma pause (140) + jitter (±18) = [167, 203]
        expect(delay).toBeGreaterThanOrEqual(BASE + 140 - JITTER);
        expect(delay).toBeLessThanOrEqual(BASE + 140 + JITTER);
      }
    });

    it("adds ~140ms pause after period", () => {
      for (let i = 0; i < 50; i++) {
        const delay = getDelay("end.");
        expect(delay).toBeGreaterThanOrEqual(BASE + 140 - JITTER);
        expect(delay).toBeLessThanOrEqual(BASE + 140 + JITTER);
      }
    });

    it("adds ~180ms pause after colon", () => {
      for (let i = 0; i < 50; i++) {
        const delay = getDelay("key:");
        expect(delay).toBeGreaterThanOrEqual(BASE + 180 - JITTER);
        expect(delay).toBeLessThanOrEqual(BASE + 180 + JITTER);
      }
    });

    it("adds ~160ms pause for em dash", () => {
      for (let i = 0; i < 50; i++) {
        const delay = getDelay("word\u2014");
        expect(delay).toBeGreaterThanOrEqual(BASE + 160 - JITTER);
        expect(delay).toBeLessThanOrEqual(BASE + 160 + JITTER);
      }
    });

    it("detects em dash anywhere in chunk", () => {
      for (let i = 0; i < 50; i++) {
        const delay = getDelay("a\u2014b");
        expect(delay).toBeGreaterThanOrEqual(BASE + 160 - JITTER);
        expect(delay).toBeLessThanOrEqual(BASE + 160 + JITTER);
      }
    });

    it("never returns below 10ms", () => {
      // Even with negative jitter, should be >= 10
      for (let i = 0; i < 100; i++) {
        const delay = getDelay("x");
        expect(delay).toBeGreaterThanOrEqual(10);
      }
    });

    it("handles empty string", () => {
      const delay = getDelay("");
      // lastChar would be undefined, no punctuation pause
      expect(delay).toBeGreaterThanOrEqual(BASE - JITTER);
      expect(delay).toBeLessThanOrEqual(BASE + JITTER);
    });

    it("handles single character", () => {
      const delay = getDelay("a");
      expect(delay).toBeGreaterThanOrEqual(BASE - JITTER);
      expect(delay).toBeLessThanOrEqual(BASE + JITTER);
    });

    it("prioritizes last character for punctuation check", () => {
      // Chunk ends with period — should get period pause
      for (let i = 0; i < 20; i++) {
        const delay = getDelay("ab.");
        expect(delay).toBeGreaterThanOrEqual(BASE + 140 - JITTER);
      }

      // Chunk ends with regular char — no punctuation pause even if period is inside
      // (period is not last char, so no period pause; no em dash either)
      for (let i = 0; i < 20; i++) {
        const delay = getDelay(".ab");
        expect(delay).toBeGreaterThanOrEqual(BASE - JITTER);
        expect(delay).toBeLessThanOrEqual(BASE + JITTER);
      }
    });
  });
});
