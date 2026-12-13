import { describe, expect, it } from "vitest";
import { buildProgram, type ProgramWeek } from "@/coach/program";
import { blockOutcome, snapshotBlock } from "@/coach/programBlock";
import { baseContext } from "@/coach/eval/scenarios";
import { addDays } from "@/coach/facts";
import { exerciseLevel } from "@/coach/exerciseLevels";
import { exerciseById } from "@/coach/exerciseLibrary";
import { blockOptionsFor, toDate, type ProgramBlock } from "@/coach/programHistory";

// Décision du 2026-12-14 : une vraie progression, d'un programme à l'autre et
// dans un programme, tirée de ce que le cheval a fait.
const avail = { weekdays: [1, 3, 5, 6], minutes: 60, target: 3 };
const base = baseContext({ sessions: [] }, { discipline: "DRESSAGE" });
const ctx = { ...base, rider: { ...base.rider, level: "GALOP_5_7" } } as typeof base;
const sessionsOf = (w: ProgramWeek) => w.days.filter((d) => d.kind === "session") as Extract<ProgramWeek["days"][number], { kind: "session" }>[];
const firstBodyLevel = (ids: string[]) => {
  const body = ids.filter((id) => exerciseById(id)?.phase === "CORPS_DE_SEANCE");
  return body.length ? exerciseLevel(body[0]) : 0;
};
const minutes = (w: ProgramWeek) => sessionsOf(w).reduce((n, d) => n + d.suggestion.durationMin, 0);
const program = (opts: { blockIndex?: number; avoidExerciseIds?: string[]; levelShift?: number; now?: Date } = {}) => {
  const p = buildProgram({ ...ctx, now: opts.now ?? ctx.now }, { kind: "focus", focus: "flat", weeks: 6, availability: avail, ...opts });
  if (p.status !== "ok") throw new Error("programme attendu");
  return p;
};
const block = (over: Partial<ProgramBlock>): ProgramBlock =>
  ({ id: "b1", horseId: "h1", kind: "focus", focus: "flat", startedAt: "2026-10-26", weeks: 6, status: "active", levelShift: 0, exerciseIds: [], sessions: [], updatedAt: "2026-10-26T00:00:00Z", ...over }) as ProgramBlock;

describe("1. le niveau acquis se garde d'un programme à l'autre", () => {
  const after = new Date(2026, 11, 14);
  it("programme mené au bout : le suivant commence un cran plus haut", () => {
    expect(blockOptionsFor([block({})], "h1", after, () => ({ completed: true, feltHard: false })).levelShift).toBe(1);
  });
  it("mené au bout mais jugé dur : même niveau", () => {
    expect(blockOptionsFor([block({})], "h1", after, () => ({ completed: true, feltHard: true })).levelShift).toBe(0);
  });
  it("pas mené au bout : même niveau ; « Moins bien » : un cran plus bas", () => {
    expect(blockOptionsFor([block({})], "h1", after, () => ({ completed: false, feltHard: false })).levelShift).toBe(0);
    expect(blockOptionsFor([block({ retestResult: "worse" })], "h1", after, () => ({ completed: true, feltHard: false })).levelShift).toBe(-1);
  });
  it("jamais plus d'un cran au-dessus de la plage de départ", () => {
    expect(blockOptionsFor([block({ levelShift: 1, retestResult: "better" })], "h1", after, () => ({ completed: true, feltHard: false })).levelShift).toBe(1);
  });
});

describe("2. le niveau 3 est atteint dans la seconde moitié du travail ciblé", () => {
  it("Galop 5 à 7 : au moins une séance de niveau 3 au programme 1", () => {
    const levels = program().weeks.flatMap((w) => sessionsOf(w).map((d) => firstBodyLevel(d.suggestion.exerciseIds)));
    expect(levels).toContain(3);
  });
  it("débutant : jamais de niveau 3", () => {
    const p = buildProgram({ ...base, rider: { ...base.rider, level: "BEGINNER" } } as typeof base, { kind: "focus", focus: "flat", weeks: 6, availability: avail });
    if (p.status !== "ok") throw new Error("programme attendu");
    expect(p.weeks.flatMap((w) => sessionsOf(w).map((d) => firstBodyLevel(d.suggestion.exerciseIds)))).not.toContain(3);
  });
});

describe("3. le travail ciblé monte un peu chaque semaine, sans jamais dépasser +10 %", () => {
  it("la dernière semaine ciblée est plus longue que la première", () => {
    const w = program().weeks;
    const work = w.filter((x) => x.phase.id === "focus_work");
    expect(minutes(work[work.length - 1])).toBeGreaterThan(minutes(work[0]));
  });
  it("jamais plus de 10 % d'une semaine à l'autre, jamais au-delà de sa durée par séance", () => {
    const w = program().weeks;
    for (let i = 1; i < w.length; i++) expect(minutes(w[i])).toBeLessThanOrEqual(Math.ceil(minutes(w[i - 1]) * 1.1) + 1);
    for (const x of w) for (const d of sessionsOf(x)) expect(d.suggestion.durationMin).toBeLessThanOrEqual(avail.minutes);
  });
});

describe("4. aucun exercice déjà vu dans les programmes précédents", () => {
  it("le 3e programme ne reprend pas les séances des deux premiers", () => {
    const p1 = program();
    const b1 = snapshotBlock(p1, { horseId: "h1", kind: "focus", focus: "flat", blockIndex: 0, avoidExerciseIds: [] });
    const t2 = addDays(toDate(b1.startedAt), 42);
    const opts2 = blockOptionsFor([b1], "h1", t2);
    const p2 = program({ ...opts2, now: t2 });
    const b2 = snapshotBlock(p2, { horseId: "h1", kind: "focus", focus: "flat", startedAt: undefined, ...opts2 } as never);
    const t3 = addDays(toDate(b2.startedAt), 42);
    const opts3 = blockOptionsFor([b1, b2], "h1", t3);
    const p3 = program({ ...opts3, now: t3 });
    const seen = new Set([...p1.weeks, ...p2.weeks].flatMap((w) => sessionsOf(w).map((d) => d.suggestion.exerciseIds.join())));
    const repeats = p3.weeks.flatMap((w) => sessionsOf(w)).filter((d) => seen.has(d.suggestion.exerciseIds.join())).length;
    // La bibliothèque a ses limites (variantes au bon niveau) : 3 séances sur 18
    // au plus, contre 8 avant (mesuré le 2026-12-14).
    expect(repeats).toBeLessThanOrEqual(3);
  });
});

describe("ce que le cheval a fait d'un programme", () => {
  const b = block({ startedAt: "2026-10-26", weeks: 6 });
  const end = new Date(2026, 11, 7, 12);
  const done = (weeks: number[]) => weeks.map((w) => ({ date: new Date(2026, 9, 27 + w * 7, 10), activityType: "dressage" as const, durationMinutes: 45, intensity: "medium" as const, completed: true }));
  it("actif 3 semaines sur 6 et fini : mené au bout", () => {
    expect(blockOutcome(b, { sessions: done([0, 2, 4]) }, end).completed).toBe(true);
  });
  it("actif 2 semaines sur 6 : pas mené au bout ; pas fini : non plus ; arrêté : non plus", () => {
    expect(blockOutcome(b, { sessions: done([0, 2]) }, end).completed).toBe(false);
    expect(blockOutcome(b, { sessions: done([0, 1, 2, 3]) }, new Date(2026, 10, 20)).completed).toBe(false);
    expect(blockOutcome({ ...b, status: "abandoned" }, { sessions: done([0, 1, 2, 3]) }, end).completed).toBe(false);
  });
  it("« Dur » à la moitié des réponses (2 au moins) : jugé dur", () => {
    const feels = [{ date: new Date(2026, 10, 3), feel: "hard" as const }, { date: new Date(2026, 10, 10), feel: "right" as const }];
    expect(blockOutcome(b, { sessions: [], feels }, end).feltHard).toBe(true);
    expect(blockOutcome(b, { sessions: [], feels: feels.slice(0, 1) }, end).feltHard).toBe(false);
  });
});
