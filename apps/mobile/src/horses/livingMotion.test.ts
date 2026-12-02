import { describe, expect, it } from "vitest";
import { burstFor, sparklesFor } from "./livingMotion";

describe("mise en scène du cheval vivant", () => {
  it("plus d'étincelles quand il rayonne, jamais aucune", () => {
    expect(sparklesFor("rayonnant").length).toBeGreaterThan(sparklesFor("content").length);
    expect(sparklesFor("attend").length).toBeGreaterThan(0);
  });

  it("chaque geste a ses signes, dans le dessin", () => {
    for (const kind of ["carotte", "pansage", "calin", "touch"] as const) {
      const b = burstFor(kind);
      expect(b.length).toBeGreaterThan(0);
      for (const it of b) {
        expect(it.x).toBeGreaterThanOrEqual(0);
        expect(it.x).toBeLessThanOrEqual(1);
      }
    }
    expect(burstFor("carotte").some((b) => b.icon === "carrot")).toBe(true);
  });
});
