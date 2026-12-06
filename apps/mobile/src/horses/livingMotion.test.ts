import { describe, expect, it } from "vitest";
import { burstFor, sparklesFor, twinkleCurve } from "./livingMotion";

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

describe("scintillement d'une étincelle", () => {
  it("s'allume à sa phase puis s'éteint, avec des points strictement croissants", () => {
    for (const phase of [0, 0.3, 0.8, 0.95]) {
      const c = twinkleCurve(phase);
      expect(c.inputRange[0]).toBe(0);
      expect(c.inputRange[c.inputRange.length - 1]).toBe(1);
      for (let i = 1; i < c.inputRange.length; i++) expect(c.inputRange[i]).toBeGreaterThan(c.inputRange[i - 1]);
      expect(c.outputRange).toHaveLength(c.inputRange.length);
      expect(Math.max(...c.outputRange)).toBe(1);
    }
  });
});
