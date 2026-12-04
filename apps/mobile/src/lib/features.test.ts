import { describe, expect, it } from "vitest";
import { LIVING_HORSE_ENABLED, MEMORIES_ENABLED, TEAM_BRAVO_ENABLED } from "./features";

describe("interrupteurs de fonctionnalités", () => {
  it("les souvenirs « Il y a un an… » sont allumés, indépendamment du cheval vivant (1.4.0)", () => {
    expect(MEMORIES_ENABLED).toBe(true);
  });

  it("les bravos restent liés au cheval vivant", () => {
    expect(TEAM_BRAVO_ENABLED).toBe(LIVING_HORSE_ENABLED);
  });
});
