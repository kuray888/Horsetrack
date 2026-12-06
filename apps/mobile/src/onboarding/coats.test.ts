import { describe, expect, it, vi } from "vitest";

vi.mock("@/i18n", () => ({ t: (s: string) => s }));

import { ONBOARDING_COATS, onboardingCoatArt } from "./coats";

describe("robes de l'onboarding", () => {
  it("chaque robe proposée a son propre dessin", () => {
    const arts = ONBOARDING_COATS.map((c) => onboardingCoatArt(c.value));
    expect(new Set(arts).size).toBe(ONBOARDING_COATS.length);
  });

  it("rien de choisi : le bai", () => {
    expect(onboardingCoatArt(null)).toBe("bai");
  });
});
