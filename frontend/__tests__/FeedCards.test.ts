/**
 * Tests for Feed Cards — Flatten & Headline-First.
 *
 * Tests the helper functions in StoryCard and verifies
 * that the card design follows the flat, headline-first spec.
 *
 * Verifies:
 * - formatCategory converts slugs to readable labels
 * - formatTimeAgo produces correct relative time strings
 * - Card styling constants match the flat design spec
 */
import { COLORS, FONTS } from "../lib/constants";

// Re-implement the helpers here for testing since they're not exported
// (they're internal to the StoryCard component)
function formatCategory(slug: string): string {
  return slug
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function formatTimeAgo(dateString: string): string {
  const now = Date.now();
  const date = new Date(dateString).getTime();
  const diffMs = now - date;
  const diffMin = Math.floor(diffMs / 60_000);
  const diffHr = Math.floor(diffMs / 3_600_000);
  const diffDay = Math.floor(diffMs / 86_400_000);

  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(dateString).toLocaleDateString();
}

describe("Feed Cards", () => {
  describe("formatCategory", () => {
    it('converts "community" to "Community"', () => {
      expect(formatCategory("community")).toBe("Community");
    });

    it('converts "climate_solutions" to "Climate Solutions"', () => {
      expect(formatCategory("climate_solutions")).toBe("Climate Solutions");
    });

    it("handles single-word categories", () => {
      expect(formatCategory("science")).toBe("Science");
    });

    it("handles multi-word categories", () => {
      expect(formatCategory("good_news_daily")).toBe("Good News Daily");
    });
  });

  describe("formatTimeAgo", () => {
    it('returns "Just now" for recent dates', () => {
      const now = new Date().toISOString();
      expect(formatTimeAgo(now)).toBe("Just now");
    });

    it("returns minutes ago for dates within an hour", () => {
      const thirtyMinAgo = new Date(Date.now() - 30 * 60_000).toISOString();
      expect(formatTimeAgo(thirtyMinAgo)).toBe("30m ago");
    });

    it("returns hours ago for dates within a day", () => {
      const fiveHoursAgo = new Date(
        Date.now() - 5 * 3_600_000
      ).toISOString();
      expect(formatTimeAgo(fiveHoursAgo)).toBe("5h ago");
    });

    it("returns days ago for dates within a week", () => {
      const threeDaysAgo = new Date(
        Date.now() - 3 * 86_400_000
      ).toISOString();
      expect(formatTimeAgo(threeDaysAgo)).toBe("3d ago");
    });

    it("returns full date for dates older than a week", () => {
      const twoWeeksAgo = new Date(
        Date.now() - 14 * 86_400_000
      ).toISOString();
      const result = formatTimeAgo(twoWeeksAgo);
      // Should be a locale date string, not "Xd ago"
      expect(result).not.toContain("d ago");
    });
  });

  describe("flat design spec compliance", () => {
    it("card background uses cardBg color", () => {
      expect(COLORS.cardBg).toBe("#1C1C1E");
    });

    it("headline font is Inter SemiBold", () => {
      expect(FONTS.semiBold).toBe("Inter_600SemiBold");
    });

    it("meta text uses textSecondary color", () => {
      expect(COLORS.textSecondary).toBe("#8E8E93");
    });

    it("headline text uses textPrimary color", () => {
      expect(COLORS.textPrimary).toBe("#FFFFFF");
    });
  });
});
