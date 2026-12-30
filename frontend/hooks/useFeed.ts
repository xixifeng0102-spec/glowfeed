/**
 * useFeed Hook
 *
 * Manages the infinite-scroll feed of positive news stories.
 * Supports cursor-based pagination, pull-to-refresh, and topic filtering.
 */
import { useState, useCallback, useEffect, useMemo } from "react";
import { getFeed } from "../lib/api";
import type { Story } from "../types";

interface FeedState {
  /** Array of stories after blocked keyword filtering */
  stories: Story[];
  /** True while the initial fetch or a refresh is happening */
  loading: boolean;
  /** True while loading the next page (infinite scroll) */
  loadingMore: boolean;
  /** True while a pull-to-refresh is in progress */
  refreshing: boolean;
  /** Error message if fetching fails */
  error: string | null;
  /** Whether there are more pages to load */
  hasMore: boolean;
  /** Currently selected topic filters */
  selectedTopics: string[];
  /** Fetch the next page of stories */
  loadMore: () => Promise<void>;
  /** Pull-to-refresh: resets to page 1 */
  refresh: () => Promise<void>;
  /** Set the topic filters (triggers a fresh fetch) */
  setTopics: (topics: string[]) => void;
}

export function useFeed(blockedKeywords: string[] = []): FeedState {
  const [rawStories, setRawStories] = useState<Story[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [selectedTopics, setSelectedTopics] = useState<string[]>([]);

  /**
   * Fetch the first page of stories.
   * Called on mount and when topics change.
   */
  const fetchInitial = useCallback(async (topics: string[]) => {
    console.log("[useFeed] fetchInitial topics=%s", JSON.stringify(topics));
    try {
      setLoading(true);
      setError(null);

      const response = await getFeed(null, topics.length > 0 ? topics : undefined);

      console.log("[useFeed] fetchInitial — got %d stories, next_cursor=%s", response.stories.length, response.next_cursor);
      setRawStories(response.stories);
      setCursor(response.next_cursor);
      setHasMore(response.next_cursor !== null);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load feed";
      console.error("[useFeed] fetchInitial failed:", message);
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Load the next page of stories (infinite scroll).
   * Does nothing if already loading or no more pages.
   */
  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore || !cursor) return;

    console.log("[useFeed] loadMore cursor=%s", cursor);
    try {
      setLoadingMore(true);

      const topics = selectedTopics.length > 0 ? selectedTopics : undefined;
      const response = await getFeed(cursor, topics);

      console.log("[useFeed] loadMore — got %d more stories", response.stories.length);
      // Append new stories to the existing list
      setRawStories((prev) => [...prev, ...response.stories]);
      setCursor(response.next_cursor);
      setHasMore(response.next_cursor !== null);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load more";
      console.error("[useFeed] loadMore failed:", message);
      setError(message);
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, hasMore, cursor, selectedTopics]);

  /**
   * Pull-to-refresh: reset pagination and fetch from the start.
   */
  const refresh = useCallback(async () => {
    console.log("[useFeed] refresh triggered");
    try {
      setRefreshing(true);
      setError(null);

      const topics = selectedTopics.length > 0 ? selectedTopics : undefined;
      const response = await getFeed(null, topics);

      console.log("[useFeed] refresh — got %d stories", response.stories.length);
      setRawStories(response.stories);
      setCursor(response.next_cursor);
      setHasMore(response.next_cursor !== null);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to refresh";
      console.error("[useFeed] refresh failed:", message);
      setError(message);
    } finally {
      setRefreshing(false);
    }
  }, [selectedTopics]);

  /**
   * Update selected topics and trigger a fresh fetch.
   */
  const setTopics = useCallback(
    (topics: string[]) => {
      console.log("[useFeed] setTopics:", topics);
      setSelectedTopics(topics);
      // Reset pagination
      setCursor(null);
      setHasMore(true);
      fetchInitial(topics);
    },
    [fetchInitial]
  );

  // Initial fetch on mount
  useEffect(() => {
    fetchInitial(selectedTopics);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Filter stories by blocked keywords on the client side (instant, no API call).
  const stories = useMemo(() => {
    if (blockedKeywords.length === 0) return rawStories;
    const lowerKws = blockedKeywords.map((kw) => kw.toLowerCase());
    return rawStories.filter((s) => {
      const text = (s.title + " " + (s.summary_plain ?? "")).toLowerCase();
      return !lowerKws.some((kw) => text.includes(kw));
    });
  }, [rawStories, blockedKeywords]);

  return {
    stories,
    loading,
    loadingMore,
    refreshing,
    error,
    hasMore,
    selectedTopics,
    loadMore,
    refresh,
    setTopics,
  };
}
