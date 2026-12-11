import { describe, expect, it } from "vitest";
import { firstActionKindFor, leadBenefitFor, resultFeatures, reviveNeeds, toggleNeed } from "./needs";

describe("besoins de l'onboarding", () => {
  it("coche et décoche, dans l'ordre d'affichage", () => {
    expect(toggleNeed([], "budget")).toEqual(["budget"]);
    expect(toggleNeed(["budget"], "care")).toEqual(["care", "budget"]);
    expect(toggleNeed(["care", "budget"], "care")).toEqual(["budget"]);
  });

  it("relit un brouillon : ignore les valeurs inconnues et les doublons", () => {
    expect(reviveNeeds(["training", "inconnu", "training", 3])).toEqual(["training"]);
    expect(reviveNeeds("care")).toEqual([]);
    expect(reviveNeeds(undefined)).toEqual([]);
  });

  it("ouvre la première action la plus utile, sans rien choisir à la place du cavalier", () => {
    expect(firstActionKindFor(["care", "training"])).toBe("care");
    expect(firstActionKindFor(["training"])).toBe("session");
    expect(firstActionKindFor(["competition"])).toBe("care");
    expect(firstActionKindFor(["training", "competition"])).toBe("session");
    expect(firstActionKindFor(["budget"])).toBeNull();
    expect(firstActionKindFor([])).toBeNull();
  });

  it("met en tête du paywall le bénéfice du premier besoin payant", () => {
    expect(leadBenefitFor(["care"])).toBe("reminders");
    expect(leadBenefitFor(["training", "competition"])).toBe("competitions");
    expect(leadBenefitFor(["budget"])).toBe("budget");
    expect(leadBenefitFor(["training"])).toBe("coach");
    expect(leadBenefitFor(["training", "team"])).toBe("coach");
    expect(leadBenefitFor(["care", "training"])).toBe("coach");
    expect(leadBenefitFor([])).toBeNull();
  });

  it("résultat : une carte par besoin, soins et séances par défaut", () => {
    expect(resultFeatures(["competition", "budget"]).map((f) => f.need)).toEqual(["competition", "budget"]);
    expect(resultFeatures([]).map((f) => f.need)).toEqual(["care", "training"]);
  });

  it("chaque carte dit honnêtement ce qui est gratuit et ce qui est Premium", () => {
    const byNeed = Object.fromEntries(resultFeatures(["care", "training", "competition", "budget", "team"]).map((f) => [f.need, f.access]));
    expect(byNeed).toEqual({ care: "partial", training: "partial", competition: "partial", budget: "partial", team: "partial" });
  });
});
