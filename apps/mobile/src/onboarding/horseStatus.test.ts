import { describe, expect, it } from "vitest";
import { coachCanPlan, horseStatusPatch, statusOf } from "./horseStatus";

describe("« Comment va … ? » (onboarding, coach de la semaine)", () => {
  it("en forme ou en reprise : le coach prépare ses séances", () => {
    expect(horseStatusPatch("fit", [])).toEqual({ fitnessLevel: "GOOD", injuries: [] });
    expect(horseStatusPatch("reopening", []).fitnessLevel).toBe("REOPENING");
    expect(coachCanPlan("fit")).toBe(true);
    expect(coachCanPlan("reopening")).toBe(true);
  });

  it("blessé ou en soins : une blessure en cours, aucune séance proposée", () => {
    const patch = horseStatusPatch("injured", []);
    expect(patch.injuries).toHaveLength(1);
    expect(patch.injuries[0].recoveryStatus).toBe("IN_PROGRESS");
    expect(coachCanPlan("injured")).toBe(false);
  });

  it("au repos : pas de séance, le carnet seulement", () => {
    expect(horseStatusPatch("resting", []).fitnessLevel).toBe("RESTING");
    expect(coachCanPlan("resting")).toBe(false);
  });

  it("changer d'avis retire la blessure ajoutée par cet écran, jamais une autre", () => {
    const other = { localId: "x", type: "Tendinite", occurredAt: null, recoveryStatus: "RECOVERED" as const, note: "" };
    const injured = horseStatusPatch("injured", [other]);
    expect(injured.injuries).toHaveLength(2);
    expect(horseStatusPatch("fit", injured.injuries).injuries).toEqual([other]);
  });

  it("relit l'état depuis le brouillon", () => {
    expect(statusOf({ fitnessLevel: null, injuries: [] })).toBeNull();
    expect(statusOf(horseStatusPatch("injured", []))).toBe("injured");
    expect(statusOf(horseStatusPatch("resting", []))).toBe("resting");
  });
});
