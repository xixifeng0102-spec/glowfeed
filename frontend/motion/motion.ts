/**
 * Motion Constants
 *
 * All spring configurations, timing constants, swipe thresholds, and haptic
 * rate-limiting values live here. Every animation and gesture component in
 * GlowFeed imports from this single source of truth so tuning is centralised.
 *
 * Spring configs use Reanimated 3's `withSpring` parameter shape:
 *   { damping, stiffness, mass }
 */

// ---------------------------------------------------------------------------
// Spring Configurations
// ---------------------------------------------------------------------------

/** Snap-back spring for cancelled swipe gestures — firm but not stiff. */
export const SNAP_BACK_SPRING = { damping: 20, stiffness: 300, mass: 0.8 };

/** Bottom-sheet spring-up animation — slightly softer for a "drawer" feel. */
export const SHEET_SPRING = { damping: 22, stiffness: 280, mass: 0.7 };

/** Card press scale animation — snappy response for micro-interaction. */
export const CARD_PRESS_SPRING = { damping: 15, stiffness: 400, mass: 0.5 };

/** Emoji pop reaction — bouncy and playful. */
export const EMOJI_POP_SPRING = { damping: 12, stiffness: 350, mass: 0.4 };

// ---------------------------------------------------------------------------
// Swipe Thresholds
// ---------------------------------------------------------------------------

/** Fraction of screen height required to commit a swipe-up transition (legacy). */
export const SWIPE_COMMIT_THRESHOLD = 0.22;

/** Absolute pixel threshold for the curtain-break swipe (spec: 80px). */
export const CURTAIN_BREAK_THRESHOLD_PX = 80;

/** Velocity (px/s) at which a swipe commits regardless of distance. */
export const SWIPE_VELOCITY_THRESHOLD = 1200;

// ---------------------------------------------------------------------------
// Haptic Rate Limiting
// ---------------------------------------------------------------------------

/** Minimum interval (ms) between haptic events during continuous gestures. */
export const HAPTIC_THROTTLE_MS = 120;

// ---------------------------------------------------------------------------
// Timing Constants
// ---------------------------------------------------------------------------

/** Milliseconds per character in the typing reveal animation. */
export const TYPING_CHAR_DELAY = 35;

/** Stagger delay (ms) between consecutive chip fade-in animations. */
export const CHIP_STAGGER_DELAY = 50;

/** Cursor blink interval (ms) for typing animations. */
export const CURSOR_BLINK_MS = 530;

// ---------------------------------------------------------------------------
// Fog Appearance (Recap text reveal)
// ---------------------------------------------------------------------------

/** Milliseconds between each word starting to fade in. */
export const FOG_WORD_DELAY = 60;

/** Duration (ms) for each word's opacity + position animation. */
export const FOG_FADE_DURATION = 400;

// ---------------------------------------------------------------------------
// Floating Arrow (Recap swipe hint)
// ---------------------------------------------------------------------------

/** Duration (ms) for one half of the bounce cycle (up or down). */
export const ARROW_BOUNCE_DURATION = 800;

/** Pixels the arrow travels in each bounce direction. */
export const ARROW_BOUNCE_DISTANCE = 10;

// ---------------------------------------------------------------------------
// Swipe Hint Pill (Recap screen)
// ---------------------------------------------------------------------------

/** Duration (ms) for the chevron float animation (one direction). */
export const SWIPE_HINT_FLOAT_DURATION = 1200;

/** Pixels the chevron floats upward. */
export const SWIPE_HINT_FLOAT_DISTANCE = 6;

/** Duration (ms) for the pill border shimmer cycle. */
export const SWIPE_HINT_SHIMMER_DURATION = 2000;

// ---------------------------------------------------------------------------
// Staggered Headlines (Daily Brief reveal)
// ---------------------------------------------------------------------------

/** Delay per word for the first headline typing effect (ms). */
export const HEADLINE_WORD_DELAY = 60;

/** Stagger delay between each headline starting its animation (ms). */
export const HEADLINE_STAGGER_DELAY = 300;

/** Stagger delay between each visual line within a headline (ms). */
export const HEADLINE_LINE_STAGGER_DELAY = 250;

/** Duration for each fade-in line animation (ms). */
export const HEADLINE_FADE_DURATION = 700;

/** TranslateY distance for fade-in headlines (px). */
export const HEADLINE_FADE_TRANSLATE_Y = 8;
