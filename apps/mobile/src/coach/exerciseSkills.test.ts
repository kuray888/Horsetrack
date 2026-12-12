import { describe, expect, it } from "vitest";
import { EXERCISE_SKILLS, FOCUS_SKILLS, exerciseHasSkill, type Skill } from "@/coach/exerciseSkills";
import { buildProgram, type ProgramWeek } from "@/coach/program";
import { snapshotBlock } from "@/coach/programBlock";
import { blockToRow, rowToBlock } from "@/coach/programBlockRow";
import { bodyKey } from "@/coach/suggestion";
import { baseContext } from "@/coach/eval/scenarios";
import { SESSION_META } from "@/lib/sessionContent";
import type { WeekPlanDay } from "@/coach/weekPlan";

const sessions = (w: ProgramWeek) => w.days.filter((d): d is Extract<WeekPlanDay, { kind: "session" }> => d.kind === "session");
const AVAIL = { weekdays: [2, 4, 6], minutes: 45, target: 3 };
const bodies = (ids: readonly string[]) => bodyKey(ids).split(",").filter(Boolean);

/** Part des exercices du corps qui travaillent la compétence. */
function share(skill: Skill | undefined, focus: "flat" | "obstacles" | "outdoor", measured: Skill) {
  const ctx = baseContext({}, { discipline: focus === "obstacles" ? "SHOW_JUMPING" : focus === "outdoor" ? "LEISURE" : "DRESSAGE" });
  const p = buildProgram(ctx, { kind: "focus", focus, weeks: 6, availability: AVAIL, ...(skill ? { skill } : {}) });
  if (p.status !== "ok") throw new Error("programme attendu");
  const all = p.weeks.flatMap((w) => sessions(w).flatMap((s) => bodies(s.suggestion.exerciseIds)));
  return { share: all.filter((id) => exerciseHasSkill(id, measured)).length / all.length, program: p };
}

describe("« Tu veux travailler quoi ? »", () => {
  it("chaque exercice du corps (hors récupération) a au moins une compétence, et chaque compétence proposée existe", () => {
    for (const [type, meta] of Object.entries(SESSION_META)) {
      if (type === "RECUPERATION") continue;
      meta.exerciseVariants.forEach((v, vi) =>
        v.forEach((step, j) => {
          if (step.phase === "CORPS_DE_SEANCE") expect(EXERCISE_SKILLS[`${type}.${vi}.${j}`]?.length ?? 0, `${type}.${vi}.${j}`).toBeGreaterThan(0);
        })
      );
    }
    for (const list of Object.values(FOCUS_SKILLS))
      for (const sk of list) expect(Object.values(EXERCISE_SKILLS).some((l) => l.includes(sk)), sk).toBe(true);
  });

  it("choisir « les transitions » en fait le cœur du programme", () => {
    const without = share(undefined, "flat", "transitions").share;
    const withSkill = share("transitions", "flat", "transitions").share;
    expect(withSkill).toBeGreaterThan(without);
    expect(withSkill).toBeGreaterThanOrEqual(0.5);
  });

  it("la compétence ne casse ni la variété ni la sécurité : aucun corps de séance répété dans le bloc", () => {
    const { program } = share("transitions", "flat", "transitions");
    const byType = new Map<string, string[]>();
    for (const w of program.weeks)
      for (const s of sessions(w).filter((x) => !x.suggestion.retest)) byType.set(s.suggestion.sessionType!, [...(byType.get(s.suggestion.sessionType!) ?? []), bodyKey(s.suggestion.exerciseIds)]);
    for (const [, list] of byType) expect(new Set(list).size).toBe(list.length);
  });

  it("le bloc garde la compétence (synchro, « Adapter la suite »)", () => {
    const { program } = share("confiance", "outdoor", "confiance");
    const b = snapshotBlock(program, { horseId: "h1", kind: "focus", focus: "outdoor", blockIndex: 0, avoidExerciseIds: [], skill: "confiance" });
    expect(b.skill).toBe("confiance");
    expect(rowToBlock(blockToRow(b, "u1"))?.skill).toBe("confiance");
    expect(rowToBlock({ ...blockToRow(b, "u1"), data: { skill: "n'importe quoi" } })?.skill).toBeUndefined();
  });
});
