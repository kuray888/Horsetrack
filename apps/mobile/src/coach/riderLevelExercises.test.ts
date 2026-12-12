import { describe, expect, it } from "vitest";
import { composeExercises } from "@/coach/suggestion";
import { exerciseById, riderLevelAtLeast } from "@/coach/exerciseLibrary";
import { allowedExercises } from "@/coach/constraints";
import { SESSION_TYPES } from "@/coach/exerciseLibrary";
import type { RiderLevel } from "@/onboarding/store";
import { weekPlan } from "@/coach/weekPlan";
import { baseContext, EVAL_NOW } from "@/coach/eval/scenarios";
import { addDays } from "@/coach/facts";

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

  it("sans barres : aucun exercice qui en demande, ni du code ni pour l'IA (règle « Ton terrain et ton matériel »)", () => {
    const ctx = baseContext({ sessions: [], grounds: { poles: false, jumps: false, trails: true } }, { discipline: "LEISURE" });
    for (let w = 0; w < 6; w++) {
      const plan = weekPlan({ ...ctx, now: addDays(EVAL_NOW, w * 7) }, { weekStart: addDays(EVAL_NOW, w * 7 - 2), availability: { weekdays: [1, 2, 3, 4, 5, 6, 7], minutes: 60, target: 5 } });
      if (plan.status !== "ok") continue;
      for (const d of plan.days) {
        if (d.kind !== "session") continue;
        expect(d.suggestion.exerciseIds.filter((id) => exerciseById(id)!.needsPoles)).toEqual([]);
        expect(allowedExercises(d.constraints).some((e) => exerciseById(e.id)!.needsPoles)).toBe(false);
      }
    }
    for (let c = 0; c < 25; c++) {
      expect(composeExercises("RENFORCEMENT", c, 0, "PRO", true).filter((id) => exerciseById(id)!.needsPoles)).toEqual([]);
      expect(composeExercises("TRAVAIL_A_PIED", c, 1, null, true).filter((id) => exerciseById(id)!.needsPoles)).toEqual([]);
    }
  });
});

describe("matériel d'un exercice qui demande des barres", () => {
  it("les barres sont au matériel, sans « aucun matériel » à côté", async () => {
    const { libraryExercises } = await import("@/coach/exerciseLibrary");
    const { SESSION_EQUIPMENT } = await import("@/lib/sessionContent");
    const poles = libraryExercises().filter((e) => e.needsPoles && e.type !== "BARRES_AU_SOL" && e.type !== "OBSTACLE");
    expect(poles.length).toBeGreaterThan(0);
    for (const e of poles) {
      expect(e.equipment).toContain(SESSION_EQUIPMENT.OBSTACLE[0]);
      expect(e.equipment).not.toContain(SESSION_EQUIPMENT.DRESSAGE_BASICS[0]);
    }
  });
});
