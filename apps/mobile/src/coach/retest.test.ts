import { describe, expect, it } from "vitest";
import { buildProgram, goalPhases } from "@/coach/program";
import { retestAsked, snapshotBlock } from "@/coach/programBlock";
import { blockOptionsFor, nextLevelShift, type ProgramBlock } from "@/coach/programHistory";
import { blockToRow, rowToBlock } from "@/coach/programBlockRow";
import { nextBlock } from "@/coach/nextBlock";
import { baseContext, EVAL_NOW } from "@/coach/eval/scenarios";
import { addDays } from "@/coach/facts";

const AVAIL = { weekdays: [2, 4, 6], minutes: 45, target: 3 };
const ctx = baseContext({}, { discipline: "DRESSAGE" });
const program = buildProgram(ctx, { kind: "focus", focus: "flat", weeks: 6, availability: AVAIL });
if (program.status !== "ok") throw new Error("programme attendu");
const block = snapshotBlock(program, { horseId: "h1", kind: "focus", focus: "flat", blockIndex: 0, avoidExerciseIds: [] });

describe("« Par rapport à la semaine 1 ? » règle le bloc suivant", () => {
  it("mieux → un cran plus haut, moins bien → un cran plus bas, jamais plus d'un cran", () => {
    expect(nextLevelShift(undefined)).toBe(0);
    expect(nextLevelShift({ retestResult: "better" })).toBe(1);
    expect(nextLevelShift({ retestResult: "worse" })).toBe(-1);
    expect(nextLevelShift({ retestResult: "same", levelShift: 1 })).toBe(1);
    expect(nextLevelShift({ retestResult: "better", levelShift: 1 })).toBe(1);
    expect(nextLevelShift({ retestResult: "worse", levelShift: 1 })).toBe(0);
  });

  it("le bloc suivant reçoit le décalage, et ses phases montent d'un cran", () => {
    const done: ProgramBlock = { ...block, retestResult: "better" };
    const options = blockOptionsFor([done], "h1", addDays(EVAL_NOW, 60));
    expect(options.levelShift).toBe(1);
    const base = goalPhases("focus", "flat", 6, 1)[0].limits?.levels;
    expect(base).toEqual({ min: 2, max: 2 });
    // La remise en forme ne monte jamais au niveau 3.
    for (const p of goalPhases("fitness", undefined, 6, 1)) expect(p.limits?.levels?.max ?? 2).toBeLessThanOrEqual(2);
  });

  it("la question n'apparaît qu'une fois la séance de reprise arrivée, jamais pour un bloc arrêté", () => {
    const retest = block.sessions!.find((s) => s.retest)!;
    const day = new Date(retest.date + "T12:00:00");
    expect(retestAsked(block, addDays(day, -1))).toBe(false);
    expect(retestAsked(block, day)).toBe(true);
    expect(retestAsked({ ...block, status: "abandoned" }, day)).toBe(false);
  });

  it("la réponse et le décalage se gardent dans la synchro", () => {
    const back = rowToBlock(blockToRow({ ...block, retestResult: "worse", levelShift: -1 }, "u1"));
    expect(back?.retestResult).toBe("worse");
    expect(back?.levelShift).toBe(-1);
    expect(rowToBlock({ ...blockToRow(block, "u1"), data: { retestResult: "bizarre", levelShift: 7 } })?.retestResult).toBeUndefined();
  });

  it("le prochain bloc proposé dit pourquoi il commence plus haut", () => {
    const n = nextBlock({ sessions: ctx.sessions, blocks: [{ ...block, retestResult: "better" }], target: 1, now: EVAL_NOW });
    expect(n.reason).toContain("un cran plus haut");
  });
});

describe("« Sa semaine » montre la semaine du bloc en cours", () => {
  it("la semaine du bloc, ses séances faites et la prochaine", async () => {
    const { blockWeekAt } = await import("@/coach/programBlock");
    const start = new Date(block.startedAt + "T00:00:00");
    const week1 = blockWeekAt(block, start, [], start)!;
    expect(week1.index).toBe(1);
    expect(week1.total).toBe(6);
    expect(week1.sessions.length).toBeGreaterThan(0);
    expect(week1.next?.date.getTime()).toBe(week1.sessions[0].date.getTime());
    // La première séance notée faite : la prochaine est la suivante.
    const first = week1.sessions[0];
    const done = [{ date: first.date, activityType: "plat" as const, durationMinutes: 30, intensity: "medium" as const, completed: true }];
    const after = blockWeekAt(block, start, done, first.date)!;
    expect(after.sessions[0].done).toBe(true);
    expect(after.next?.date.getTime()).not.toBe(first.date.getTime());
    // Hors du bloc : rien.
    expect(blockWeekAt(block, addDays(start, 7 * 10), [], start)).toBeNull();
  });
});
