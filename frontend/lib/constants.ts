/**
 * App constants - colors, spacing, config
 */

export const COLORS = {
  background: "#0B0B0F",
  backgroundGradientStart: "#0B0B0F",
  backgroundGradientMid: "#0F0F15",
  backgroundGradientEnd: "#0B0B0F",
  accentGlow: "#FF7A00",
  accent: "#FF7A00",
  /** MSTR-style brand orange — used for typewriter cursor, interactive highlights */
  accentOrange: "#F58220",
  /** Brighter orange — for buttons and strong emphasis */
  accentBright: "#FF6A00",
  textPrimary: "#FFFFFF",
  textSecondary: "#8E8E93",
  cardBg: "#1C1C1E",
  cardBorder: "#2C2C2E",
  success: "#30D158",
  error: "#FF453A",
};

/**
 * Inter font family names.
 * These match the export names from @expo-google-fonts/inter.
 */
export const FONTS = {
  regular: "Inter_400Regular",
  semiBold: "Inter_600SemiBold",
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || "http://localhost:8000";
export const FEED_PAGE_SIZE = 20;

// How long the app must be backgrounded before showing recap on return (ms)
export const RECAP_AWAY_THRESHOLD_MS = 5_000;

export const TOPICS = [
  "community",
  "science",
  "health",
  "animals",
  "education",
  "climate_solutions",
  "kindness",
  "other",
] as const;

export type Topic = (typeof TOPICS)[number];
