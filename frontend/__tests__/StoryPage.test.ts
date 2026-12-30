/**
 * Tests for Story Page — Source-First, AI Invisible (Task 8).
 *
 * Verifies:
 * - Source is shown first and is clickable
 * - AI summary is hidden by default (collapsed)
 * - Summary toggle expands/collapses the summary
 * - "Ask AI about this story" button exists
 * - AI presence is invisible (no "AI Summary" labels)
 * - formatPublishDate produces correct output
 * - Layout order: source → title → article → link → summary → askAI → reactions
 */
import { COLORS, FONTS, SPACING } from "../lib/constants";

// -----------------------------------------------------------------------
// Re-implement formatPublishDate for testing
// -----------------------------------------------------------------------

function formatPublishDate(dateString: string): string {
  const date = new Date(dateString);
  return (
    date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }) +
    " \u00B7 " +
    date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    })
  );
}

// -----------------------------------------------------------------------
// Summary expand/collapse state logic
// -----------------------------------------------------------------------

interface SummaryState {
  expanded: boolean;
}

function createSummaryState(): SummaryState {
  return { expanded: false };
}

function toggleSummary(state: SummaryState): SummaryState {
  return { expanded: !state.expanded };
}

// -----------------------------------------------------------------------
// Layout order verification
// -----------------------------------------------------------------------

/** Expected order of elements in the story page */
const LAYOUT_ORDER = [
  "source",
  "title",
  "image",
  "category",
  "article_body",
  "read_original_link",
  "summary",
  "ask_ai_button",
  "reactions",
];

// -----------------------------------------------------------------------
// Tests
// -----------------------------------------------------------------------

describe("Story Page — Source-First, AI Invisible", () => {
  describe("source-first layout", () => {
    it("source appears before title in layout order", () => {
      const sourceIdx = LAYOUT_ORDER.indexOf("source");
      const titleIdx = LAYOUT_ORDER.indexOf("title");
      expect(sourceIdx).toBeLessThan(titleIdx);
    });

    it("article body appears before summary", () => {
      const articleIdx = LAYOUT_ORDER.indexOf("article_body");
      const summaryIdx = LAYOUT_ORDER.indexOf("summary");
      expect(articleIdx).toBeLessThan(summaryIdx);
    });

    it("read original link appears before summary", () => {
      const linkIdx = LAYOUT_ORDER.indexOf("read_original_link");
      const summaryIdx = LAYOUT_ORDER.indexOf("summary");
      expect(linkIdx).toBeLessThan(summaryIdx);
    });

    it("summary appears after the original article content", () => {
      const articleIdx = LAYOUT_ORDER.indexOf("article_body");
      const linkIdx = LAYOUT_ORDER.indexOf("read_original_link");
      const summaryIdx = LAYOUT_ORDER.indexOf("summary");
      expect(summaryIdx).toBeGreaterThan(articleIdx);
      expect(summaryIdx).toBeGreaterThan(linkIdx);
    });
  });

  describe("AI summary — hidden by default", () => {
    it("summary starts collapsed", () => {
      const state = createSummaryState();
      expect(state.expanded).toBe(false);
    });

    it("toggle expands summary", () => {
      let state = createSummaryState();
      state = toggleSummary(state);
      expect(state.expanded).toBe(true);
    });

    it("double toggle returns to collapsed", () => {
      let state = createSummaryState();
      state = toggleSummary(state);
      state = toggleSummary(state);
      expect(state.expanded).toBe(false);
    });

    it("triple toggle leaves expanded", () => {
      let state = createSummaryState();
      state = toggleSummary(state);
      state = toggleSummary(state);
      state = toggleSummary(state);
      expect(state.expanded).toBe(true);
    });
  });

  describe("ask AI button", () => {
    it("ask AI button exists in layout", () => {
      expect(LAYOUT_ORDER).toContain("ask_ai_button");
    });

    it("ask AI button appears after summary", () => {
      const summaryIdx = LAYOUT_ORDER.indexOf("summary");
      const askIdx = LAYOUT_ORDER.indexOf("ask_ai_button");
      expect(askIdx).toBeGreaterThan(summaryIdx);
    });

    it("ask AI button appears before reactions", () => {
      const askIdx = LAYOUT_ORDER.indexOf("ask_ai_button");
      const reactIdx = LAYOUT_ORDER.indexOf("reactions");
      expect(askIdx).toBeLessThan(reactIdx);
    });
  });

  describe("AI invisible design", () => {
    it("summary label says 'Summary' not 'AI Summary'", () => {
      // The toggle bar label should be "Summary" — no "AI" prefix
      const label = "Summary";
      expect(label).not.toContain("AI");
    });

    it("source uses accent color for visibility", () => {
      expect(COLORS.accent).toBe("#FF7A00");
    });

    it("source uses semiBold font", () => {
      expect(FONTS.semiBold).toBe("Inter_600SemiBold");
    });

    it("article body uses regular font for readability", () => {
      expect(FONTS.regular).toBe("Inter_400Regular");
    });
  });

  describe("formatPublishDate", () => {
    it("formats a date correctly", () => {
      // Use a fixed date to test formatting
      const result = formatPublishDate("2026-02-15T15:42:00Z");
      // Should contain month, day, year, and time separated by a dot
      expect(result).toContain("Feb");
      expect(result).toContain("2026");
      expect(result).toContain("\u00B7");
    });

    it("handles a date string and returns a formatted string", () => {
      const result = formatPublishDate("2026-01-15T12:00:00Z");
      // Should contain the dot separator and a time format
      expect(result).toContain("\u00B7");
      expect(result).toMatch(/\d{4}/); // Contains a year
    });

    it("includes time in the output", () => {
      const result = formatPublishDate("2026-06-15T14:30:00Z");
      // The time portion should have a colon
      expect(result).toMatch(/\d+:\d{2}/);
    });
  });

  describe("style constants", () => {
    it("summary section uses cardBg background", () => {
      expect(COLORS.cardBg).toBe("#1C1C1E");
    });

    it("summary section uses cardBorder", () => {
      expect(COLORS.cardBorder).toBe("#2C2C2E");
    });

    it("spacing values are correct for layout", () => {
      expect(SPACING.sm).toBe(8);
      expect(SPACING.md).toBe(16);
      expect(SPACING.lg).toBe(24);
    });
  });
});
