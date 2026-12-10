import { describe, expect, it } from "vitest";
import { paywallVersionFor } from "./planKind";

describe("paywall_version suit la vraie page 1", () => {
  it("« Sa première semaine » : v4", () => expect(paywallVersionFor("onboarding", "first_week")).toBe("v4"));
  it("« Le mois de … » (cheval blessé ou au repos) : v3", () => expect(paywallVersionFor("onboarding", "month")).toBe("v3"));
  it("page 1 inconnue : v3, jamais un v4 supposé", () => expect(paywallVersionFor("onboarding", null)).toBe("v3"));
  it("hors onboarding : v2", () => expect(paywallVersionFor("add_horse_limit", "first_week")).toBe("v2"));
});
