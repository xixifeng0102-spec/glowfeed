/**
 * Tests for the useDailyBrief hook.
 *
 * Verifies:
 * - Fetches top 3 headlines from the feed on mount
 * - Handles loading state correctly
 * - Handles error state correctly
 * - Returns empty array when feed has no stories
 * - Returns fewer than 3 headlines if feed has fewer stories
 * - refresh() re-fetches headlines
 */
import { renderHook, waitFor, act } from "@testing-library/react-native";
import { getFeed } from "../lib/api";
import { useDailyBrief } from "../hooks/useDailyBrief";

// Mock the API module
jest.mock("../lib/api", () => ({
  getFeed: jest.fn(),
}));

const mockGetFeed = getFeed as jest.MockedFunction<typeof getFeed>;

// Helper: create a mock story with a given title
function makeStory(title: string) {
  return {
    id: `story-${title}`,
    source: "Test Source",
    title,
    url: `https://example.com/${title}`,
    published_at: "2026-02-19T12:00:00Z",
    image_url: null,
    category: "science",
    politics_intensity: 0,
    positivity_score: 0.9,
    trump_related: false,
    summary_plain: `Summary of ${title}`,
    summary_funny: null,
    created_at: "2026-02-19T12:00:00Z",
  };
}

describe("useDailyBrief", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("fetches top 3 headlines on mount", async () => {
    mockGetFeed.mockResolvedValueOnce({
      stories: [
        makeStory("Solar farm powers 10,000 homes"),
        makeStory("Ocean cleanup removes 1M tons of plastic"),
        makeStory("New vaccine shows 95% efficacy"),
        makeStory("Extra story that should not appear"),
      ],
      next_cursor: null,
    });

    const { result } = renderHook(() => useDailyBrief());

    // Initially loading
    expect(result.current.loading).toBe(true);
    expect(result.current.headlines).toEqual([]);

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    // Should have exactly 3 headlines
    expect(result.current.headlines).toEqual([
      "Solar farm powers 10,000 homes",
      "Ocean cleanup removes 1M tons of plastic",
      "New vaccine shows 95% efficacy",
    ]);
    expect(result.current.error).toBeNull();
  });

  it("handles API error", async () => {
    mockGetFeed.mockRejectedValueOnce(new Error("Network error"));

    const { result } = renderHook(() => useDailyBrief());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.headlines).toEqual([]);
    expect(result.current.error).toBe("Network error");
  });

  it("handles non-Error thrown value", async () => {
    mockGetFeed.mockRejectedValueOnce("Something went wrong");

    const { result } = renderHook(() => useDailyBrief());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.error).toBe("Failed to load headlines");
  });

  it("returns empty array when feed has no stories", async () => {
    mockGetFeed.mockResolvedValueOnce({
      stories: [],
      next_cursor: null,
    });

    const { result } = renderHook(() => useDailyBrief());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.headlines).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  it("returns fewer than 3 headlines if feed has fewer stories", async () => {
    mockGetFeed.mockResolvedValueOnce({
      stories: [makeStory("Only one story")],
      next_cursor: null,
    });

    const { result } = renderHook(() => useDailyBrief());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.headlines).toEqual(["Only one story"]);
  });

  it("refresh() re-fetches headlines", async () => {
    // First fetch
    mockGetFeed.mockResolvedValueOnce({
      stories: [
        makeStory("Headline A"),
        makeStory("Headline B"),
        makeStory("Headline C"),
      ],
      next_cursor: null,
    });

    const { result } = renderHook(() => useDailyBrief());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.headlines).toEqual([
      "Headline A",
      "Headline B",
      "Headline C",
    ]);

    // Second fetch after refresh
    mockGetFeed.mockResolvedValueOnce({
      stories: [
        makeStory("Updated A"),
        makeStory("Updated B"),
        makeStory("Updated C"),
      ],
      next_cursor: null,
    });

    await act(async () => {
      await result.current.refresh();
    });

    await waitFor(() => {
      expect(result.current.headlines).toEqual([
        "Updated A",
        "Updated B",
        "Updated C",
      ]);
    });

    expect(mockGetFeed).toHaveBeenCalledTimes(2);
  });

  it("calls getFeed with no arguments", async () => {
    mockGetFeed.mockResolvedValueOnce({
      stories: [makeStory("Test")],
      next_cursor: null,
    });

    renderHook(() => useDailyBrief());

    await waitFor(() => {
      expect(mockGetFeed).toHaveBeenCalledTimes(1);
    });

    expect(mockGetFeed).toHaveBeenCalledWith();
  });
});
