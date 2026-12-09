import { describe, expect, it } from "vitest";
import { RIDER_LEVEL_STEPS, riderLevelHint } from "./riderLevels";

describe("ton niveau, avec des repères concrets (onboarding)", () => {
  it("du débutant au professionnel, chacun avec ce qu'on sait déjà faire", () => {
    expect(RIDER_LEVEL_STEPS).toEqual(["BEGINNER", "GALOP_1_4", "AMATEUR", "PRO"]);
    for (const l of RIDER_LEVEL_STEPS) expect(riderLevelHint(l).length).toBeGreaterThan(15);
    expect(riderLevelHint("BEGINNER")).toMatch(/pas|trot/i);
  });
  it("niveau non choisi ou ancien niveau : pas de repère inventé", () => {
    expect(riderLevelHint(null)).toBe("");
  });
});
