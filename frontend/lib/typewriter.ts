/**
 * Typewriter utility functions
 *
 * Pure logic for chunk-based typewriter animations.
 * Extracted from ChunkTypewriterText for testability.
 */

/** Base delay between chunks (ms). */
export const BASE_CHUNK_DELAY = 45;

/** Extra pause after comma or period (ms). */
export const PAUSE_COMMA_PERIOD = 140;

/** Extra pause after colon (ms). */
export const PAUSE_COLON = 180;

/** Extra pause after em dash — (ms). */
export const PAUSE_EM_DASH = 160;

/** Maximum random jitter applied to each delay (ms). */
export const JITTER_RANGE = 18;

/**
 * Determine the chunk size for this tick (2–4 characters).
 * Uses Math.random so each tick feels slightly different.
 */
export function getChunkSize(): number {
  return Math.floor(Math.random() * 3) + 2; // 2, 3, or 4
}

/**
 * Calculate the delay after revealing a chunk, factoring in
 * punctuation pauses and random jitter.
 */
export function getDelay(chunk: string): number {
  let delay = BASE_CHUNK_DELAY;

  // Check the last character of the chunk for punctuation
  const lastChar = chunk[chunk.length - 1];

  if (lastChar === "," || lastChar === ".") {
    delay += PAUSE_COMMA_PERIOD;
  } else if (lastChar === ":") {
    delay += PAUSE_COLON;
  } else if (lastChar === "\u2014" || chunk.includes("\u2014")) {
    // em dash (—)
    delay += PAUSE_EM_DASH;
  }

  // Add random jitter: ±JITTER_RANGE
  const jitter = Math.floor(Math.random() * JITTER_RANGE * 2) - JITTER_RANGE;
  delay += jitter;

  return Math.max(delay, 10); // never go below 10ms
}
