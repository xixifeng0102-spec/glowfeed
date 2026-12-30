/**
 * useAuth Hook
 *
 * Manages authentication state via Supabase Auth.
 * Supports Google OAuth and anonymous (guest) sign-in.
 * Persists sessions automatically via ExpoSecureStoreAdapter.
 */
import { useState, useEffect, useCallback, useRef } from "react";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { makeRedirectUri } from "expo-auth-session";
import { supabase } from "../lib/supabase";
import { getMe, recordOpen } from "../lib/api";
import type { User } from "../types";
import type { Session } from "@supabase/supabase-js";

interface AuthState {
  /** The app user profile from public.users, or null */
  user: User | null;
  /** True while initial session check is in progress */
  loading: boolean;
  /** Error message if auth fails */
  error: string | null;
  /** True once initial auth check is complete */
  isReady: boolean;
  /** True if the user is an anonymous guest */
  isGuest: boolean;
  /** The raw Supabase session */
  session: Session | null;
  /** Sign in anonymously (guest mode) */
  signInAnonymously: () => Promise<void>;
  /** Sign in with Google OAuth */
  signInWithGoogle: () => Promise<void>;
  /** Sign out and clear session */
  signOut: () => Promise<void>;
  /** Re-fetch user profile from backend */
  refreshUser: () => Promise<void>;
}

export function useAuth(): AuthState {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isReady, setIsReady] = useState(false);

  const isGuest = user?.auth_provider === "anonymous";
  const openRecorded = useRef(false);

  /**
   * Load the app user profile from the backend using the current session.
   */
  const loadProfile = useCallback(async (accessToken?: string) => {
    try {
      const me = await getMe(accessToken);
      console.log("[useAuth] loaded profile: id=%s provider=%s", me.id, me.auth_provider);
      setUser(me);
      // Record app open for recap timing (fire-and-forget, once per mount)
      if (!openRecorded.current) {
        openRecorded.current = true;
        recordOpen().catch((err) => {
          console.warn("[useAuth] recordOpen failed (non-critical):", err);
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load profile";
      console.error("[useAuth] loadProfile failed:", message);
      setError(message);
    }
  }, []);

  /**
   * Initialize: check for an existing Supabase session.
   */
  useEffect(() => {
    let mounted = true;

    async function init() {
      console.log("[useAuth] initializing...");
      try {
        const { data: { session: existing } } = await supabase.auth.getSession();
        console.log("[useAuth] existing session:", existing ? "found" : "none");

        if (mounted) {
          setSession(existing);
          if (existing) {
            await loadProfile();
          }
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : "Auth init failed";
        console.error("[useAuth] init error:", message);
        if (mounted) setError(message);
      } finally {
        if (mounted) {
          setLoading(false);
          setIsReady(true);
          console.log("[useAuth] initialization complete");
        }
      }
    }

    init();

    // Listen for auth state changes (e.g. Google OAuth callback via deep link)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, newSession) => {
        console.log("[useAuth] auth state changed: event=%s", event);
        if (!mounted) return;

        setSession(newSession);

        if (newSession && (event === "SIGNED_IN" || event === "TOKEN_REFRESHED")) {
          await loadProfile(newSession.access_token);
        } else if (event === "SIGNED_OUT") {
          setUser(null);
        }
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadProfile]);

  /**
   * Sign in as an anonymous guest.
   */
  const signInAnonymously = useCallback(async () => {
    console.log("[useAuth] signing in anonymously...");
    setLoading(true);
    setError(null);
    try {
      const { error: authError } = await supabase.auth.signInAnonymously();
      if (authError) throw authError;
      // onAuthStateChange will fire SIGNED_IN and call loadProfile
    } catch (err) {
      const message = err instanceof Error ? err.message : "Anonymous sign-in failed";
      console.error("[useAuth] signInAnonymously error:", message);
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Sign in with Google OAuth via Supabase (PKCE flow).
   * Uses both WebBrowser.openAuthSessionAsync and a Linking listener
   * so that the redirect is captured regardless of which mechanism fires.
   */
  const signInWithGoogle = useCallback(async () => {
    console.log("[useAuth] signing in with Google...");
    setLoading(true);
    setError(null);
    try {
      const redirectTo = makeRedirectUri({ path: "auth/callback" });
      console.log("[useAuth] redirect URI:", redirectTo);

      const { data, error: authError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo, skipBrowserRedirect: true },
      });
      if (authError) throw authError;
      if (!data?.url) throw new Error("No OAuth URL returned from Supabase");

      // Log the full OAuth URL for debugging
      console.log("[useAuth] OAuth URL:", data.url);
      const oauthUrl = new URL(data.url);
      console.log("[useAuth] code_challenge:", oauthUrl.searchParams.get("code_challenge"));
      console.log("[useAuth] code_challenge_method:", oauthUrl.searchParams.get("code_challenge_method"));
      console.log("[useAuth] redirect_to:", oauthUrl.searchParams.get("redirect_to"));

      console.log("[useAuth] opening browser...");

      // Race: whichever captures the redirect first wins
      const callbackUrl = await new Promise<string | null>((resolve) => {
        let resolved = false;
        const done = (url: string | null) => {
          if (resolved) return;
          resolved = true;
          linkSub.remove();
          resolve(url);
        };

        // Path A: deep link listener (fires when the OS opens the app via glowfeed://)
        const linkSub = Linking.addEventListener("url", ({ url }) => {
          console.log("[useAuth] deep link received:", url);
          done(url);
        });

        // Path B: WebBrowser captures the redirect itself
        WebBrowser.openAuthSessionAsync(data.url, redirectTo)
          .then((result) => {
            console.log("[useAuth] WebBrowser result:", result.type);
            if (result.type === "success" && result.url) {
              done(result.url);
            } else {
              done(null);
            }
          })
          .catch(() => done(null));
      });

      // Dismiss the in-app browser if it's still open
      WebBrowser.dismissBrowser();

      if (!callbackUrl) {
        console.log("[useAuth] sign-in cancelled");
        return;
      }

      console.log("[useAuth] callback URL received:", callbackUrl.substring(0, 80));

      // Extract the auth code from the callback URL
      const url = new URL(callbackUrl);
      const code = url.searchParams.get("code");

      if (code) {
        console.log("[useAuth] exchanging code for session...");
        const { error: sessionError } = await supabase.auth.exchangeCodeForSession(code);
        if (sessionError) throw sessionError;
        console.log("[useAuth] session established");
        // onAuthStateChange will fire SIGNED_IN and call loadProfile
      } else {
        console.warn("[useAuth] no code in callback URL");
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Google sign-in failed";
      console.error("[useAuth] signInWithGoogle error:", message);
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Sign out: clear Supabase session and app state.
   */
  const signOut = useCallback(async () => {
    console.log("[useAuth] signing out...");
    try {
      await supabase.auth.signOut();
      setUser(null);
      setSession(null);
    } catch (err) {
      console.error("[useAuth] signOut error:", err);
    }
  }, []);

  /**
   * Re-fetch the current user's profile from the backend.
   */
  const refreshUser = useCallback(async () => {
    console.log("[useAuth] refreshing user...");
    try {
      const me = await getMe();
      setUser(me);
      console.log("[useAuth] user refreshed: id=%s", me.id);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to refresh";
      console.error("[useAuth] refresh failed:", message);
      setError(message);
    }
  }, []);

  return {
    user,
    loading,
    error,
    isReady,
    isGuest,
    session,
    signInAnonymously,
    signInWithGoogle,
    signOut,
    refreshUser,
  };
}
