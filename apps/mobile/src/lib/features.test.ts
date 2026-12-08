import { describe, expect, it } from "vitest";
import { LIVING_HORSE_ENABLED, COAT_STEP_ENABLED, MEMORIES_ENABLED, TEAM_BRAVO_ENABLED } from "./features";

describe("interrupteurs de fonctionnalités", () => {
  it("les souvenirs « Il y a un an… » sont allumés, indépendamment du cheval vivant (1.4.0)", () => {
    expect(MEMORIES_ENABLED).toBe(true);
  });

  it("les bravos de l'équipe sont allumés seuls en 1.4.0", () => {
    expect(LIVING_HORSE_ENABLED).toBe(false);
    expect(TEAM_BRAVO_ENABLED).toBe(true);
  });

  it("l'écran de la robe est éteint : sans dessin, il ne sert plus qu'à colorer le médaillon (2026-12-08)", () => {
    expect(COAT_STEP_ENABLED).toBe(false);
  });
});
