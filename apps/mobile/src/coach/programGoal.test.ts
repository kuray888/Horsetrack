import { describe, expect, it } from "vitest";
import { goalChoices, goalProgram, recommendedProgram, sameProgram } from "@/coach/programGoal";

describe("objectif choisi à l'onboarding → son programme", () => {
  it("chaque objectif donne un programme précis", () => {
    expect(goalProgram("fitness", { discipline: "DRESSAGE", reopening: false })).toEqual({ kind: "fitness" });
    expect(goalProgram("flat", { discipline: "SHOW_JUMPING", reopening: false })).toEqual({ kind: "focus", focus: "flat" });
    expect(goalProgram("obstacles", { discipline: "SHOW_JUMPING", reopening: false })).toEqual({ kind: "focus", focus: "obstacles" });
    expect(goalProgram("outdoor", { discipline: "LEISURE", reopening: false })).toEqual({ kind: "focus", focus: "outdoor" });
    expect(goalProgram("competition", { discipline: "DRESSAGE", reopening: false })).toEqual({ kind: "competition" });
  });
  it("« savoir quoi faire » : l'axe central de sa discipline, la remise en forme s'il reprend", () => {
    expect(goalProgram("guide", { discipline: "DRESSAGE", reopening: false })).toEqual({ kind: "focus", focus: "flat" });
    expect(goalProgram("guide", { discipline: "SHOW_JUMPING", reopening: false })).toEqual({ kind: "focus", focus: "obstacles" });
    expect(goalProgram("guide", { discipline: "LEISURE", reopening: false })).toEqual({ kind: "focus", focus: "outdoor" });
    expect(goalProgram("guide", { discipline: "SHOW_JUMPING", reopening: true })).toEqual({ kind: "fitness" });
  });
  it("« savoir quoi faire » ne mène jamais à un axe impossible", () => {
    expect(goalProgram("guide", { discipline: "SHOW_JUMPING", reopening: false, possible: ["flat", "groundwork"] })).toEqual({ kind: "focus", focus: "flat" });
  });
  it("seuls les objectifs possibles pour ce cheval sont proposés", () => {
    expect(goalChoices(["flat", "obstacles", "outdoor", "groundwork"])).toEqual(["guide", "fitness", "flat", "obstacles", "outdoor", "competition"]);
    expect(goalChoices(["flat", "groundwork"])).toEqual(["guide", "fitness", "flat", "competition"]);
  });
});

describe("un seul programme conseillé, le même partout", () => {
  const base = { goal: "obstacles" as const, discipline: "SHOW_JUMPING" as const, reopening: false, possible: ["flat", "obstacles", "outdoor"] as const };
  it("Premium : le prochain programme personnalisé passe avant l'objectif", () => {
    const r = recommendedProgram({ ...base, personal: { kind: "focus", focus: "outdoor" } });
    expect(r).toEqual({ program: { kind: "focus", focus: "outdoor" }, personal: true });
  });
  it("sans personnalisé : l'objectif de l'onboarding, sinon l'axe de la discipline", () => {
    expect(recommendedProgram({ ...base, personal: null }).program).toEqual({ kind: "focus", focus: "obstacles" });
    expect(recommendedProgram({ ...base, goal: null, discipline: "DRESSAGE", personal: null }).program).toEqual({ kind: "focus", focus: "flat" });
  });
  it("sameProgram compare le type et l'axe", () => {
    expect(sameProgram({ kind: "focus", focus: "flat" }, { kind: "focus", focus: "flat" })).toBe(true);
    expect(sameProgram({ kind: "focus", focus: "flat" }, { kind: "focus", focus: "outdoor" })).toBe(false);
    expect(sameProgram({ kind: "fitness" }, { kind: "fitness" })).toBe(true);
  });
});
