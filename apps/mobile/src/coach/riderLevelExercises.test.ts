import { describe, expect, it } from "vitest";
import { composeExercises } from "@/coach/suggestion";
import { exerciseById, riderLevelAtLeast } from "@/coach/exerciseLibrary";
import { allowedExercises } from "@/coach/constraints";
import { SESSION_TYPES } from "@/coach/exerciseLibrary";
import type { RiderLevel } from "@/onboarding/store";

const tooHard = (ids: string[], level: RiderLevel | null) => ids.filter((id) => !riderLevelAtLeast(level, exerciseById(id)!.minRiderLevel));

describe("difficulté des exercices selon le Galop", () => {
  it("niveau inconnu ou Galop 1 à 4 : jamais un exercice réservé au Galop 5 et plus", () => {
    for (const level of [null, "BEGINNER", "GALOP_1_4"] as const)
      for (const type of ["OBSTACLE", "SORTIE_EXTERIEURE", "RENFORCEMENT", "ASSOUPLISSEMENT"] as const)
        for (let cycle = 0; cycle < 30; cycle++)
          for (const used of [0, 1]) {
            const ids = composeExercises(type, cycle, used, level);
            // Seul le niveau propre à l'exercice compte ici (le type est filtré ailleurs).
            expect(ids.filter((id) => exerciseById(id)!.minRiderLevel === "GALOP_5_7")).toEqual([]);
          }
  });

  it("Galop 5 et plus : les exercices exigeants reviennent dans la rotation", () => {
    const all = Array.from({ length: 20 }, (_, c) => composeExercises("OBSTACLE", c, 0, "GALOP_5_7")).flat();
    expect(all.some((id) => exerciseById(id)!.minRiderLevel === "GALOP_5_7")).toBe(true);
    expect(tooHard(all, "GALOP_5_7")).toEqual([]);
  });

  it("l'IA ne reçoit que les exercices de son niveau", () => {
    const c = { restRequired: false, allowedTypes: SESSION_TYPES, maxIntensity: "HIGH" as const, minDurationMin: 20, maxDurationMin: 60, rules: [], riderLevel: "GALOP_1_4" as const };
    expect(allowedExercises(c).some((e) => e.title.includes("5 foulées au galop"))).toBe(false);
    expect(allowedExercises({ ...c, riderLevel: "AMATEUR" }).some((e) => e.title.includes("5 foulées au galop"))).toBe(true);
  });
});
