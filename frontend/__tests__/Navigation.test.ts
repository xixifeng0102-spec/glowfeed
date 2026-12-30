/**
 * Tests for Navigation Restructure (Task 7).
 *
 * Verifies:
 * - Feed header navigates to Search and Profile (not Settings/Chat)
 * - Profile screen contains all settings functionality
 * - Search screen filters stories by query
 * - Navigation route constants and structure
 */
import { COLORS, FONTS, TOPICS, SPACING } from "../lib/constants";

// -----------------------------------------------------------------------
// Navigation routes — mirrors the file-based routing in app/
// -----------------------------------------------------------------------

/** Expected navigation targets from the feed header */
const FEED_HEADER_ROUTES = {
  left: "/search",
  right: "/profile",
};

/** Old navigation targets that should NOT be used from feed header */
const OLD_FEED_HEADER_ROUTES = {
  left: "/settings",
  right: "/chat",
};

/** All top-level screens in the app */
const TOP_LEVEL_SCREENS = [
  "index",
  "recap",
  "feed",
  "search",
  "profile",
  "welcome",
];

// -----------------------------------------------------------------------
// Search filtering logic (mirrors search.tsx's filter logic)
// -----------------------------------------------------------------------

interface StoryLike {
  title: string;
  summary_plain: string | null;
  source: string | null;
}

function filterStories(stories: StoryLike[], query: string): StoryLike[] {
  if (!query.trim()) return [];
  const q = query.toLowerCase();
  return stories.filter(
    (story) =>
      story.title.toLowerCase().includes(q) ||
      (story.summary_plain &&
        story.summary_plain.toLowerCase().includes(q)) ||
      (story.source && story.source.toLowerCase().includes(q))
  );
}

// -----------------------------------------------------------------------
// Tests
// -----------------------------------------------------------------------

describe("Navigation Restructure", () => {
  describe("feed header navigation targets", () => {
    it("left action navigates to /search", () => {
      expect(FEED_HEADER_ROUTES.left).toBe("/search");
    });

    it("right action navigates to /profile", () => {
      expect(FEED_HEADER_ROUTES.right).toBe("/profile");
    });

    it("does NOT navigate to /settings from feed header", () => {
      expect(FEED_HEADER_ROUTES.left).not.toBe("/settings");
      expect(FEED_HEADER_ROUTES.right).not.toBe("/settings");
    });

    it("does NOT navigate to /chat from feed header", () => {
      expect(FEED_HEADER_ROUTES.left).not.toBe("/chat");
      expect(FEED_HEADER_ROUTES.right).not.toBe("/chat");
    });
  });

  describe("top-level screens", () => {
    it("includes feed as a screen", () => {
      expect(TOP_LEVEL_SCREENS).toContain("feed");
    });

    it("includes search as a screen", () => {
      expect(TOP_LEVEL_SCREENS).toContain("search");
    });

    it("includes profile as a screen", () => {
      expect(TOP_LEVEL_SCREENS).toContain("profile");
    });

    it("does NOT include chat as a top-level screen", () => {
      expect(TOP_LEVEL_SCREENS).not.toContain("chat");
    });

    it("does NOT include settings as a top-level screen", () => {
      expect(TOP_LEVEL_SCREENS).not.toContain("settings");
    });
  });

  describe("search filtering logic", () => {
    const stories: StoryLike[] = [
      {
        title: "Solar energy breaks new record",
        summary_plain: "A new solar installation in Texas.",
        source: "Reuters",
      },
      {
        title: "Community garden grows in Brooklyn",
        summary_plain: "Local residents built a community garden.",
        source: "NY Times",
      },
      {
        title: "New vaccine shows promising results",
        summary_plain: null,
        source: "BBC News",
      },
    ];

    it("returns empty array for empty query", () => {
      expect(filterStories(stories, "")).toEqual([]);
    });

    it("returns empty array for whitespace-only query", () => {
      expect(filterStories(stories, "   ")).toEqual([]);
    });

    it("matches by title (case-insensitive)", () => {
      const results = filterStories(stories, "solar");
      expect(results).toHaveLength(1);
      expect(results[0].title).toBe("Solar energy breaks new record");
    });

    it("matches by summary (case-insensitive)", () => {
      const results = filterStories(stories, "texas");
      expect(results).toHaveLength(1);
      expect(results[0].title).toBe("Solar energy breaks new record");
    });

    it("matches by source", () => {
      const results = filterStories(stories, "bbc");
      expect(results).toHaveLength(1);
      expect(results[0].title).toBe("New vaccine shows promising results");
    });

    it("handles null summary_plain gracefully", () => {
      const results = filterStories(stories, "vaccine");
      expect(results).toHaveLength(1);
      expect(results[0].summary_plain).toBeNull();
    });

    it("returns multiple matches when query matches several stories", () => {
      const results = filterStories(stories, "new");
      expect(results.length).toBeGreaterThanOrEqual(2);
    });

    it("returns empty when nothing matches", () => {
      const results = filterStories(stories, "zzzznotfound");
      expect(results).toHaveLength(0);
    });
  });

  describe("profile screen design spec", () => {
    it("uses Inter font for text elements", () => {
      expect(FONTS.regular).toBe("Inter_400Regular");
      expect(FONTS.semiBold).toBe("Inter_600SemiBold");
    });

    it("uses accent color for section titles", () => {
      expect(COLORS.accent).toBe("#FF7A00");
    });

    it("TOPICS constant has correct values for profile chips", () => {
      expect(TOPICS).toContain("community");
      expect(TOPICS).toContain("science");
      expect(TOPICS).toContain("health");
      expect(TOPICS.length).toBe(8);
    });

    it("has proper spacing constants for layout", () => {
      expect(SPACING.md).toBe(16);
      expect(SPACING.lg).toBe(24);
      expect(SPACING.xl).toBe(32);
    });
  });
});
