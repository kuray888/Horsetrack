import { describe, expect, it } from "vitest";
import { goalChoices, goalProgram } from "@/coach/programGoal";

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
