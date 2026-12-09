import { describe, expect, it } from "vitest";
import { weekPlan, type WeekPlanDay } from "@/coach/weekPlan";
import { baseContext } from "@/coach/eval/scenarios";
import { applyEdits, moveTargets, movedTo, replacementFor, withExercise } from "./weekEdit";

const MONDAY = new Date(2026, 10, 2);
const ctx = baseContext({ now: new Date(2026, 10, 2, 7), sessions: [], forecast: null });
const plan = weekPlan(ctx, { weekStart: MONDAY, availability: { weekdays: [1, 2, 3, 4, 5, 6, 7], minutes: 60, target: 3 } });
const days = plan.status === "ok" ? plan.days : [];
const sessions = days.filter((d): d is Extract<WeekPlanDay, { kind: "session" }> => d.kind === "session");

describe("modifier sa semaine", () => {
  it("une séance se déplace vers un jour libre où elle est autorisée", () => {
    const targets = moveTargets(ctx, days, sessions[0]);
    expect(targets.length).toBeGreaterThan(0);
    for (const t of targets) expect(days.find((d) => d.date.getTime() === t.getTime())?.kind).toBe("free");
    expect(movedTo(sessions[0].suggestion, targets[0]).targetDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("pas de saut la veille d'un concours", () => {
    const jumpCtx = baseContext(
      {
        now: new Date(2026, 10, 2, 7),
        sessions: [],
        forecast: null,
        appointments: [{ type: "concours", date: new Date(2026, 10, 7), endDate: null, nextDueDate: null, competitionLevel: null, cost: null, result: null }],
      },
      { discipline: "SHOW_JUMPING" }
    );
    const p = weekPlan(jumpCtx, { weekStart: MONDAY, availability: { weekdays: [1, 2, 3, 4, 5, 6, 7], minutes: 60, target: 2 } });
    if (p.status !== "ok") throw new Error("plan");
    const fake = { ...p.days.find((d) => d.kind === "session")!, suggestion: { ...(p.days.find((d) => d.kind === "session") as Extract<WeekPlanDay, { kind: "session" }>).suggestion, sessionType: "OBSTACLE" as const } } as Extract<WeekPlanDay, { kind: "session" }>;
    const eve = new Date(2026, 10, 6);
    expect(moveTargets(jumpCtx, p.days, fake).some((d) => d.getTime() === eve.getTime())).toBe(false);
  });

  it("un exercice se remplace par un autre de la même phase, jamais un doublon", () => {
    const s = sessions[0];
    const next = replacementFor(s, 0);
    expect(next).not.toBeNull();
    expect(s.suggestion.exerciseIds).not.toContain(next);
    const replaced = withExercise(s.suggestion, 0, next!);
    expect(replaced.exerciseIds[0]).toBe(next);
    expect(replaced.exerciseIds.slice(1)).toEqual(s.suggestion.exerciseIds.slice(1));
  });
});

describe("la semaine modifiée", () => {
  it("la séance déplacée prend son nouveau jour, l'ancien redevient libre", () => {
    const s = sessions[0];
    const to = moveTargets(ctx, days, s)[0];
    const shown = applyEdits(days, { [s.date.getTime()]: movedTo(s.suggestion, to) });
    expect(shown.find((d) => d.date.getTime() === to.getTime())?.kind).toBe("session");
    expect(shown.find((d) => d.date.getTime() === to.getTime())?.origin).toBe(s.date.getTime());
    expect(shown.find((d) => d.date.getTime() === s.date.getTime())?.kind).toBe("free");
    expect(shown.filter((d) => d.kind === "session")).toHaveLength(sessions.length);
  });
});
