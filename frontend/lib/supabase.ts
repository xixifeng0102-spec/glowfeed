/**
 * Supabase Client Setup
 *
 * Initializes the Supabase client with AsyncStorage for session persistence.
 * Note: SecureStore has a 2048-byte limit which Supabase JWTs exceed.
 * AsyncStorage has no size limit and is the recommended approach.
 */
import "react-native-url-polyfill";
import {
  getRandomValues as expoCryptoGetRandomValues,
  digestStringAsync,
  CryptoDigestAlgorithm,
} from "expo-crypto";
import { createClient } from "@supabase/supabase-js";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

// Polyfill WebCrypto for React Native so Supabase PKCE uses SHA256 instead of plain.
// gotrue-js checks: crypto, crypto.subtle, and TextEncoder.
if (typeof globalThis.crypto === "undefined") {
  globalThis.crypto = {} as Crypto;
}
if (typeof globalThis.crypto.getRandomValues === "undefined") {
  globalThis.crypto.getRandomValues = expoCryptoGetRandomValues as any;
}
if (typeof globalThis.crypto.subtle === "undefined") {
  globalThis.crypto.subtle = {
    digest: async (
      _algorithm: AlgorithmIdentifier,
      data: BufferSource,
    ): Promise<ArrayBuffer> => {
      // gotrue-js calls: crypto.subtle.digest('SHA-256', TextEncoder.encode(verifier))
      // The verifier is ASCII text, so decoding bytes back to string is safe.
      const inputStr = new TextDecoder().decode(data as ArrayBuffer);
      const hexHash = await digestStringAsync(
        CryptoDigestAlgorithm.SHA256,
        inputStr,
      );
      // Convert hex string → ArrayBuffer
      const bytes = hexHash.match(/.{2}/g)!.map((b) => parseInt(b, 16));
      return new Uint8Array(bytes).buffer;
    },
  } as SubtleCrypto;
}

// Read env vars for Supabase connection
const supabaseUrl =
  process.env.EXPO_PUBLIC_SUPABASE_URL ??
  "https://xaxgkqzjclwvccakdckl.supabase.co";
const supabaseAnonKey =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ??
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhheGdrcXpqY2x3dmNjYWtkY2tsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzAzNDc5MDIsImV4cCI6MjA4NTkyMzkwMn0.oHCqidKFLq9zONSY6EMqHLW_WvN6pxjgVg3You_f-GE";

// Create the Supabase client with platform-aware storage
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    // AsyncStorage on native (no size limit), localStorage on web
    storage: Platform.OS !== "web" ? AsyncStorage : undefined,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    // PKCE flow is more secure and reliable for mobile OAuth
    flowType: "pkce",
  },
});
