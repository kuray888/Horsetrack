import { describe, expect, it } from "vitest";
import { EXERCISE_LEVELS, exerciseLevel, shiftLevels } from "@/coach/exerciseLevels";
import { buildProgram, type ProgramWeek } from "@/coach/program";
import { baseContext } from "@/coach/eval/scenarios";
import { SESSION_META, type SessionType } from "@/lib/sessionContent";
import type { WeekPlanDay } from "@/coach/weekPlan";

const sessions = (w: ProgramWeek) => w.days.filter((d): d is Extract<WeekPlanDay, { kind: "session" }> => d.kind === "session");
/** Niveau du premier exercice du corps de chaque séance (celui qui porte la progression). */
const firstBodyLevels = (w: ProgramWeek) =>
  sessions(w)
    .filter((s) => !s.suggestion.retest)
    .map((s) => {
      const id = s.suggestion.exerciseIds.find((x) => {
        const [type, v, j] = x.split(".");
        return SESSION_META[type as SessionType].exerciseVariants[Number(v)][Number(j)].phase === "CORPS_DE_SEANCE";
      });
      return id ? exerciseLevel(id) : 0;
    });
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const AVAIL = { weekdays: [2, 4, 6], minutes: 45, target: 3 };

describe("difficulté des exercices", () => {
  it("chaque exercice du corps de séance a un niveau (sauf la récupération, toute douce)", () => {
    for (const [type, meta] of Object.entries(SESSION_META)) {
      if (type === "RECUPERATION") continue;
      meta.exerciseVariants.forEach((v, vi) =>
        v.forEach((step, j) => {
          if (step.phase === "CORPS_DE_SEANCE") expect(EXERCISE_LEVELS[`${type}.${vi}.${j}`], `${type}.${vi}.${j}`).toBeDefined();
        })
      );
    }
  });

  it("« progresser » : bases au niveau 1, puis la difficulté monte", () => {
    const ctx = baseContext({}, { discipline: "DRESSAGE" });
    const p = buildProgram(ctx, { kind: "focus", focus: "flat", weeks: 6, availability: AVAIL });
    if (p.status !== "ok") throw new Error("programme attendu");
    const base = p.weeks.filter((w) => w.phase.id === "focus_base").flatMap(firstBodyLevels);
    const work = p.weeks.filter((w) => w.phase.id === "focus_work").flatMap(firstBodyLevels);
    expect(base.every((l) => l === 1)).toBe(true);
    expect(work.every((l) => l >= 2)).toBe(true);
    expect(avg(work)).toBeGreaterThan(avg(base));
  });

  it("la remise en forme ne dépasse jamais le niveau 2 ; la reprise reste au niveau 1", () => {
    const ctx = baseContext({}, { discipline: "LEISURE" });
    const fit = buildProgram(ctx, { kind: "fitness", weeks: 6, availability: AVAIL });
    if (fit.status !== "ok") throw new Error("programme attendu");
    expect(fit.weeks.flatMap(firstBodyLevels).every((l) => l <= 2)).toBe(true);
    const rep = buildProgram(ctx, { kind: "reprise", weeks: 3, availability: AVAIL });
    if (rep.status !== "ok") throw new Error("programme attendu");
    expect(rep.weeks.slice(0, 2).flatMap(firstBodyLevels).every((l) => l === 1)).toBe(true);
  });

  it("décaler d'un cran reste entre 1 et 3", () => {
    expect(shiftLevels({ min: 1, max: 1 }, 1)).toEqual({ min: 2, max: 2 });
    expect(shiftLevels({ min: 2, max: 3 }, 1)).toEqual({ min: 3, max: 3 });
    expect(shiftLevels({ min: 1, max: 2 }, -1)).toEqual({ min: 1, max: 1 });
  });
});
