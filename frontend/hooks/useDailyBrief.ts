/**
 * useDailyBrief Hook
 *
 * Fetches the top 3 headlines for the Daily Brief starting screen.
 * Uses the feed endpoint and extracts titles from the first 3 stories.
 */
import { useState, useEffect, useCallback } from "react";
import { getFeed } from "../lib/api";

interface DailyBriefState {
  /** Top 3 headlines for the starting screen */
  headlines: string[];
  /** True while fetching headlines */
  loading: boolean;
  /** Error message if fetching fails */
  error: string | null;
  /** Manually re-fetch headlines */
  refresh: () => Promise<void>;
}

const HEADLINE_COUNT = 3;

export function useDailyBrief(): DailyBriefState {
  const [headlines, setHeadlines] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchHeadlines = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const feed = await getFeed();
      const titles = feed.stories
        .slice(0, HEADLINE_COUNT)
        .map((s) => s.title);

      setHeadlines(titles);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to load headlines";
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  const refresh = useCallback(async () => {
    await fetchHeadlines();
  }, [fetchHeadlines]);

  useEffect(() => {
    fetchHeadlines();
  }, [fetchHeadlines]);

  return { headlines, loading, error, refresh };
}
