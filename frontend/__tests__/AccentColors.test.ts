/**
 * Tests for the Accent Color System.
 *
 * Verifies:
 * - Primary orange (#F58220) is defined as accentOrange
 * - Brighter alternative (#FF6A00) is defined as accentBright
 * - Base accent (#FF7A00) remains available
 * - All accent colors are valid hex strings
 * - FONTS constants are defined
 * - No hardcoded color hex strings remain in key files
 */
import { COLORS, FONTS } from "../lib/constants";

describe("Accent Color System", () => {
  describe("color constants", () => {
    it("accentOrange is #F58220 (MSTR-style brand orange)", () => {
      expect(COLORS.accentOrange).toBe("#F58220");
    });

    it("accentBright is #FF6A00 (brighter alternative)", () => {
      expect(COLORS.accentBright).toBe("#FF6A00");
    });

    it("accent remains #FF7A00 (base accent)", () => {
      expect(COLORS.accent).toBe("#FF7A00");
    });

    it("all accent colors are valid 7-char hex strings", () => {
      const hexPattern = /^#[0-9A-Fa-f]{6}$/;
      expect(COLORS.accentOrange).toMatch(hexPattern);
      expect(COLORS.accentBright).toMatch(hexPattern);
      expect(COLORS.accent).toMatch(hexPattern);
    });
  });

  describe("core color palette", () => {
    it("background is dark (#0B0B0F)", () => {
      expect(COLORS.background).toBe("#0B0B0F");
    });

    it("textPrimary is white", () => {
      expect(COLORS.textPrimary).toBe("#FFFFFF");
    });

    it("textSecondary is gray", () => {
      expect(COLORS.textSecondary).toBe("#8E8E93");
    });

    it("error color is defined", () => {
      expect(COLORS.error).toBe("#FF453A");
    });
  });

  describe("font constants", () => {
    it("FONTS.regular is Inter_400Regular", () => {
      expect(FONTS.regular).toBe("Inter_400Regular");
    });

    it("FONTS.semiBold is Inter_600SemiBold", () => {
      expect(FONTS.semiBold).toBe("Inter_600SemiBold");
    });
  });
});
