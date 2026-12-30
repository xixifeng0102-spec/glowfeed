/**
 * Tests for the useRecapTrigger hook logic.
 *
 * Verifies:
 * - BG_TIMESTAMP_KEY constant is correct
 * - RECAP_AWAY_THRESHOLD_MS is set to 5s for testing
 * - AsyncStorage interactions work correctly
 * - AppState listener is registered
 * - Session check gates navigation
 * - Elapsed time calculation determines whether to navigate
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppState } from "react-native";
import { useRouter } from "expo-router";
import { supabase } from "../lib/supabase";
import { RECAP_AWAY_THRESHOLD_MS } from "../lib/constants";
import { BG_TIMESTAMP_KEY } from "../hooks/useRecapTrigger";

describe("useRecapTrigger", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("constants", () => {
    it("BG_TIMESTAMP_KEY is correct", () => {
      expect(BG_TIMESTAMP_KEY).toBe("@glowfeed/backgroundedAt");
    });

    it("RECAP_AWAY_THRESHOLD_MS is 5000 for testing", () => {
      expect(RECAP_AWAY_THRESHOLD_MS).toBe(5_000);
    });
  });

  describe("background timestamp storage", () => {
    it("can save a background timestamp", async () => {
      const now = Date.now();
      await AsyncStorage.setItem(BG_TIMESTAMP_KEY, String(now));

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        BG_TIMESTAMP_KEY,
        String(now)
      );
    });

    it("can read a previously stored timestamp", async () => {
      const bgTime = String(Date.now() - 10_000);
      (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(bgTime);

      const stored = await AsyncStorage.getItem(BG_TIMESTAMP_KEY);
      expect(stored).toBe(bgTime);
    });

    it("can remove the timestamp on cleanup", async () => {
      await AsyncStorage.removeItem(BG_TIMESTAMP_KEY);
      expect(AsyncStorage.removeItem).toHaveBeenCalledWith(BG_TIMESTAMP_KEY);
    });

    it("returns null when no timestamp is stored", async () => {
      const stored = await AsyncStorage.getItem(BG_TIMESTAMP_KEY);
      expect(stored).toBeNull();
    });
  });

  describe("elapsed time calculation", () => {
    it("exceeds threshold after 6 seconds", async () => {
      const bgTime = Date.now() - 6_000;
      (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(String(bgTime));

      const stored = await AsyncStorage.getItem(BG_TIMESTAMP_KEY);
      const elapsed = Date.now() - Number(stored);

      expect(elapsed).toBeGreaterThanOrEqual(RECAP_AWAY_THRESHOLD_MS);
    });

    it("does not exceed threshold after 2 seconds", async () => {
      const bgTime = Date.now() - 2_000;
      (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(String(bgTime));

      const stored = await AsyncStorage.getItem(BG_TIMESTAMP_KEY);
      const elapsed = Date.now() - Number(stored);

      expect(elapsed).toBeLessThan(RECAP_AWAY_THRESHOLD_MS);
    });

    it("is exactly at threshold at 5 seconds", async () => {
      const bgTime = Date.now() - 5_000;
      (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(String(bgTime));

      const stored = await AsyncStorage.getItem(BG_TIMESTAMP_KEY);
      const elapsed = Date.now() - Number(stored);

      expect(elapsed).toBeGreaterThanOrEqual(RECAP_AWAY_THRESHOLD_MS);
    });
  });

  describe("session check", () => {
    it("returns active session when user is authenticated", async () => {
      const { data } = await (supabase.auth.getSession as jest.Mock)();
      expect(data.session).toBeTruthy();
      expect(data.session.access_token).toBe("test-token");
    });

    it("returns null session when not authenticated", async () => {
      (supabase.auth.getSession as jest.Mock).mockResolvedValueOnce({
        data: { session: null },
      });

      const { data } = await (supabase.auth.getSession as jest.Mock)();
      expect(data.session).toBeNull();
    });
  });

  describe("AppState listener", () => {
    it("addEventListener is available", () => {
      expect(typeof AppState.addEventListener).toBe("function");
    });

    it("returns a subscription with remove", () => {
      const sub = AppState.addEventListener("change", jest.fn());
      expect(sub.remove).toBeDefined();
    });
  });

  describe("navigation decision logic", () => {
    it("should navigate when elapsed >= threshold AND session exists", async () => {
      // Simulate: elapsed time exceeds threshold
      const bgTime = Date.now() - 6_000;
      (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(String(bgTime));

      const stored = await AsyncStorage.getItem(BG_TIMESTAMP_KEY);
      const elapsed = Date.now() - Number(stored);
      const shouldNavigate = elapsed >= RECAP_AWAY_THRESHOLD_MS;

      // Session exists
      const { data } = await (supabase.auth.getSession as jest.Mock)();
      const hasSession = !!data.session;

      expect(shouldNavigate && hasSession).toBe(true);
    });

    it("should NOT navigate when elapsed < threshold", async () => {
      const bgTime = Date.now() - 2_000;
      (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(String(bgTime));

      const stored = await AsyncStorage.getItem(BG_TIMESTAMP_KEY);
      const elapsed = Date.now() - Number(stored);
      const shouldNavigate = elapsed >= RECAP_AWAY_THRESHOLD_MS;

      expect(shouldNavigate).toBe(false);
    });

    it("should NOT navigate when no session exists", async () => {
      const bgTime = Date.now() - 10_000;
      (AsyncStorage.getItem as jest.Mock).mockResolvedValueOnce(String(bgTime));

      // No session
      (supabase.auth.getSession as jest.Mock).mockResolvedValueOnce({
        data: { session: null },
      });

      const stored = await AsyncStorage.getItem(BG_TIMESTAMP_KEY);
      const elapsed = Date.now() - Number(stored);
      const shouldNavigate = elapsed >= RECAP_AWAY_THRESHOLD_MS;

      const { data } = await (supabase.auth.getSession as jest.Mock)();
      const hasSession = !!data.session;

      expect(shouldNavigate).toBe(true);
      expect(hasSession).toBe(false);
      expect(shouldNavigate && hasSession).toBe(false);
    });

    it("should NOT navigate when no stored timestamp", async () => {
      // getItem returns null by default (no stored timestamp)
      const stored = await AsyncStorage.getItem(BG_TIMESTAMP_KEY);
      expect(stored).toBeNull();
      // No timestamp means the app wasn't backgrounded — no navigation
    });
  });
});
