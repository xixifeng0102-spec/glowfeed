/**
 * useRecapTrigger Hook
 *
 * Monitors app background/foreground transitions. If the app has been
 * backgrounded for longer than RECAP_AWAY_THRESHOLD_MS, navigates the
 * user back to the recap screen on return.
 *
 * Uses AsyncStorage so the timestamp survives app kills (cold start
 * is handled separately in index.tsx).
 */
import { useEffect, useRef } from "react";
import { AppState, AppStateStatus } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { supabase } from "../lib/supabase";
import { RECAP_AWAY_THRESHOLD_MS } from "../lib/constants";

export const BG_TIMESTAMP_KEY = "@glowfeed/backgroundedAt";

export function useRecapTrigger() {
  const router = useRouter();
  const appState = useRef(AppState.currentState);

  useEffect(() => {
    const subscription = AppState.addEventListener(
      "change",
      async (nextState: AppStateStatus) => {
        const prev = appState.current;
        appState.current = nextState;

        if (prev === "active" && nextState !== "active") {
          // Leaving active (inactive or background) — save timestamp.
          // On iOS the transition is active → inactive → background,
          // so we must capture on the first departure from active.
          await AsyncStorage.setItem(BG_TIMESTAMP_KEY, String(Date.now()));
          console.log("[useRecapTrigger] app left active → %s, timestamp saved", nextState);
        } else if (prev !== "active" && nextState === "active") {
          // Returning to foreground — check elapsed time
          const stored = await AsyncStorage.getItem(BG_TIMESTAMP_KEY);
          await AsyncStorage.removeItem(BG_TIMESTAMP_KEY);

          if (stored) {
            const elapsed = Date.now() - Number(stored);
            console.log("[useRecapTrigger] returned after %dms", elapsed);

            if (elapsed >= RECAP_AWAY_THRESHOLD_MS) {
              // Only redirect if there's an active session
              const {
                data: { session },
              } = await supabase.auth.getSession();

              if (session) {
                console.log("[useRecapTrigger] threshold met, navigating to recap");
                router.replace("/recap");
              }
            }
          }
        }
      }
    );

    return () => subscription.remove();
  }, [router]);
}
