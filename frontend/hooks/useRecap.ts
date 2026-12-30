/**
 * useRecap Hook
 *
 * Fetches the daily recap — an AI-generated summary of the day's
 * positive news, plus a few highlight stories.
 */
import { useState, useEffect, useCallback } from "react";
import { getRecap } from "../lib/api";
import type { Recap } from "../types";

interface RecapState {
  /** The recap object, or null while loading / on error */
  recap: Recap | null;
  /** True while the recap is being fetched */
  loading: boolean;
  /** Error message if fetching fails */
  error: string | null;
  /** Manually re-fetch the recap */
  refresh: () => Promise<void>;
}

export function useRecap(): RecapState {
  const [recap, setRecap] = useState<Recap | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  /**
   * Fetch the daily recap from the backend.
   * The endpoint can return null when no recap is available yet.
   */
  const fetchRecap = useCallback(async () => {
    console.log("[useRecap] fetching recap...");
    try {
      setLoading(true);
      setError(null);

      const data = await getRecap();
      console.log("[useRecap] recap fetched:", data ? "found" : "null");
      if (data) console.log("[useRecap] recap_text:", data.recap_text?.slice(0, 80));
      setRecap(data ?? null);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load recap";
      console.error("[useRecap] fetch failed:", message);
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Public refresh method — re-fetches the recap.
   */
  const refresh = useCallback(async () => {
    console.log("[useRecap] refresh triggered");
    await fetchRecap();
  }, [fetchRecap]);

  // Fetch on mount
  useEffect(() => {
    fetchRecap();
  }, [fetchRecap]);

  return { recap, loading, error, refresh };
}
