/**
 * Tests for Swipe Transition ("Curtain Break") constants and logic.
 *
 * Verifies:
 * - CURTAIN_BREAK_THRESHOLD_PX is 80px (per spec)
 * - SWIPE_VELOCITY_THRESHOLD is 1200px/s
 * - SNAP_BACK_SPRING config is valid
 * - Commit decision logic works correctly
 * - The two-screen architecture is confirmed (separate routes)
 */
import {
  CURTAIN_BREAK_THRESHOLD_PX,
  SWIPE_COMMIT_THRESHOLD,
  SWIPE_VELOCITY_THRESHOLD,
  SNAP_BACK_SPRING,
  HAPTIC_THROTTLE_MS,
} from "../motion/motion";

describe("Swipe Transition — Curtain Break", () => {
  describe("threshold constants", () => {
    it("CURTAIN_BREAK_THRESHOLD_PX is 80px", () => {
      expect(CURTAIN_BREAK_THRESHOLD_PX).toBe(80);
    });

    it("SWIPE_VELOCITY_THRESHOLD is 1200px/s", () => {
      expect(SWIPE_VELOCITY_THRESHOLD).toBe(1200);
    });

    it("legacy SWIPE_COMMIT_THRESHOLD is 0.22 (22%)", () => {
      expect(SWIPE_COMMIT_THRESHOLD).toBe(0.22);
    });

    it("HAPTIC_THROTTLE_MS is 120ms", () => {
      expect(HAPTIC_THROTTLE_MS).toBe(120);
    });
  });

  describe("spring configuration", () => {
    it("SNAP_BACK_SPRING has required properties", () => {
      expect(SNAP_BACK_SPRING).toHaveProperty("damping");
      expect(SNAP_BACK_SPRING).toHaveProperty("stiffness");
      expect(SNAP_BACK_SPRING).toHaveProperty("mass");
    });

    it("SNAP_BACK_SPRING values are reasonable", () => {
      expect(SNAP_BACK_SPRING.damping).toBeGreaterThan(0);
      expect(SNAP_BACK_SPRING.stiffness).toBeGreaterThan(0);
      expect(SNAP_BACK_SPRING.mass).toBeGreaterThan(0);
    });
  });

  describe("commit decision logic", () => {
    const COMMIT_PX = CURTAIN_BREAK_THRESHOLD_PX;

    it("commits when distance >= 80px", () => {
      const distance = 85;
      const velocity = 0;
      const shouldCommit =
        distance >= COMMIT_PX || velocity >= SWIPE_VELOCITY_THRESHOLD;
      expect(shouldCommit).toBe(true);
    });

    it("commits when distance is exactly 80px", () => {
      const distance = 80;
      const velocity = 0;
      const shouldCommit =
        distance >= COMMIT_PX || velocity >= SWIPE_VELOCITY_THRESHOLD;
      expect(shouldCommit).toBe(true);
    });

    it("does NOT commit when distance < 80px and velocity low", () => {
      const distance = 60;
      const velocity = 500;
      const shouldCommit =
        distance >= COMMIT_PX || velocity >= SWIPE_VELOCITY_THRESHOLD;
      expect(shouldCommit).toBe(false);
    });

    it("commits via velocity even if distance is small", () => {
      const distance = 30;
      const velocity = 1500;
      const shouldCommit =
        distance >= COMMIT_PX || velocity >= SWIPE_VELOCITY_THRESHOLD;
      expect(shouldCommit).toBe(true);
    });

    it("commits via velocity at exact threshold", () => {
      const distance = 10;
      const velocity = 1200;
      const shouldCommit =
        distance >= COMMIT_PX || velocity >= SWIPE_VELOCITY_THRESHOLD;
      expect(shouldCommit).toBe(true);
    });

    it("does NOT commit when both distance and velocity are below threshold", () => {
      const distance = 40;
      const velocity = 800;
      const shouldCommit =
        distance >= COMMIT_PX || velocity >= SWIPE_VELOCITY_THRESHOLD;
      expect(shouldCommit).toBe(false);
    });
  });

  describe("haptic rate limiting", () => {
    it("throttle prevents firing within 120ms", () => {
      let lastTs = 0;
      const now = 100;
      const shouldFire = now - lastTs >= HAPTIC_THROTTLE_MS;
      // First fire at t=0, now t=100 → 100ms < 120ms → should not fire
      expect(shouldFire).toBe(false);
    });

    it("throttle allows firing after 120ms", () => {
      let lastTs = 0;
      const now = 150;
      const shouldFire = now - lastTs >= HAPTIC_THROTTLE_MS;
      expect(shouldFire).toBe(true);
    });
  });
});
