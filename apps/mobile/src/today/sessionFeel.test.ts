import { describe, expect, it } from "vitest";
import { askFeelAfterSave, feelTrend, feelForNext, feelsOf, horseAfterForNext, horseAfterOf, withFeel, withHorseAfter, type SessionFeel } from "./sessionFeel";
import { baseContext, EVAL_NOW } from "@/coach/eval/scenarios";
import { addDays, buildCoachFacts } from "@/coach/facts";
import { buildConstraints } from "@/coach/constraints";
import { codeSuggestion } from "@/coach/suggestion";
import { weekPlan } from "@/coach/weekPlan";
import { buildProgram } from "@/coach/program";

const day = (n: number) => addDays(EVAL_NOW, n);
const feel = (n: number, f: SessionFeel) => ({ date: day(n), feel: f });

describe("« Comment c'était ? »", () => {
  it("garde un ressenti par jour et par cheval, relit sans les valeurs inconnues", () => {
    let map = withFeel({}, "h1", "hard", day(-2));
    map = withFeel(map, "h1", "easy", day(-2));
    map = withFeel(map, "h1", "right", day(-1));
    expect(map.h1.map((r) => r.feel)).toEqual(["easy", "right"]);
    expect(feelsOf({ h1: [{ day: "2026-10-27", feel: "bof" as SessionFeel }, { day: "x", feel: "easy" }] }, "h1")).toEqual([]);
    expect(feelsOf(null, "h1")).toEqual([]);
  });

  it("ne vaut que pour la séance suivante, et 10 jours au plus", () => {
    expect(feelForNext([feel(-2, "hard")], [], EVAL_NOW)).toEqual({ feel: "hard", daysAgo: 2 });
    // Une séance faite entre-temps : c'était déjà « la suivante ».
    expect(feelForNext([feel(-3, "hard")], [{ date: day(-1), activityType: "dressage" }], EVAL_NOW)).toBeNull();
    // Un repos noté entre-temps ne compte pas comme une séance.
    expect(feelForNext([feel(-3, "hard")], [{ date: day(-1), activityType: "repos" }], EVAL_NOW)?.feel).toBe("hard");
    expect(feelForNext([feel(-11, "hard")], [], EVAL_NOW)).toBeNull();
    // Le jour même ne compte pas pour une séance le même jour.
    expect(feelForNext([feel(0, "hard")], [], EVAL_NOW)).toBeNull();
  });

  it("une séance prévue entre les deux compte aussi : dans un bloc, seule la première séance à venir est allégée", () => {
    const planned = [
      { date: day(1), completed: false, activityType: "dressage" },
      { date: day(3), completed: false, activityType: "dressage" },
    ];
    expect(feelForNext([feel(-1, "hard")], planned, day(1))?.feel).toBe("hard");
    expect(feelForNext([feel(-1, "hard")], planned, day(3))).toBeNull();
  });

  it("« Dur » : la séance suivante plus douce, jamais plus intense ni plus longue que la règle", () => {
    const ctx = baseContext({ sessions: [], feels: [feel(-1, "hard")] });
    const facts = buildCoachFacts(ctx);
    const c = buildConstraints(facts);
    expect(c.rules.some((r) => r.code === "feel_hard")).toBe(true);
    expect(c.maxIntensity).not.toBe("HIGH");
    expect(c.maxDurationMin).toBeLessThanOrEqual(40);
  });

  it("« Facile » : 5 min de plus, jamais au-delà de la limite du jour", () => {
    const plain = baseContext({ sessions: [] });
    const easy = baseContext({ sessions: [], feels: [feel(-1, "easy")] });
    const a = codeSuggestion(buildCoachFacts(plain), buildConstraints(buildCoachFacts(plain)));
    const factsEasy = buildCoachFacts(easy);
    const constraints = buildConstraints(factsEasy);
    const b = codeSuggestion(factsEasy, constraints);
    expect(a.durationMin).toBeLessThan(constraints.maxDurationMin);
    expect(b.durationMin).toBe(Math.min(constraints.maxDurationMin, a.durationMin + 5));
    expect(b.reason).toContain("5 min de plus");
  });

  it("dans le plan de la semaine, seule la première séance en tient compte", () => {
    const ctx = baseContext({ sessions: [], feels: [feel(-1, "hard")] });
    const plan = weekPlan(ctx, { weekStart: day(-2), availability: { weekdays: [3, 5, 7], minutes: 60, target: 3 } });
    if (plan.status !== "ok") throw new Error("plan attendu");
    const sessions = plan.days.filter((d) => d.kind === "session");
    expect(sessions.length).toBeGreaterThan(1);
    const hasRule = sessions.map((d) => (d.kind === "session" ? d.constraints.rules.some((r) => r.code === "feel_hard") : false));
    expect(hasRule[0]).toBe(true);
    expect(hasRule.slice(1).every((x) => !x)).toBe(true);
  });

  it("après « C'est fait » : une vraie séance du jour, pas un repos, et une seule fois par jour", () => {
    const done = (activityType: string) => [{ date: EVAL_NOW, completed: true, activityType, horseId: "h" }];
    const base = { kind: "session", feels: [], horseId: "h", now: EVAL_NOW };
    expect(askFeelAfterSave({ ...base, sessions: done("dressage") })).toBe(true);
    expect(askFeelAfterSave({ ...base, sessions: done("repos") })).toBe(false);
    expect(askFeelAfterSave({ ...base, kind: "care", sessions: done("dressage") })).toBe(false);
    expect(askFeelAfterSave({ ...base, feels: [feel(0, "easy")], sessions: done("dressage") })).toBe(false);
    expect(askFeelAfterSave({ ...base, sessions: [{ date: day(-1), completed: true, activityType: "dressage", horseId: "h" }] })).toBe(false);
  });

  it("tendance sur 6 semaines, au moins 2 ressentis", () => {
    expect(feelTrend([feel(-1, "hard")], EVAL_NOW)).toBeNull();
    expect(feelTrend([feel(-1, "hard"), feel(-3, "right")], EVAL_NOW)).toBe("hard");
    expect(feelTrend([feel(-1, "easy"), feel(-3, "right")], EVAL_NOW)).toBe("easy");
    expect(feelTrend([feel(-1, "easy"), feel(-3, "easy"), feel(-5, "hard"), feel(-6, "right"), feel(-7, "right")], EVAL_NOW)).toBeNull();
    expect(feelTrend([feel(-50, "hard"), feel(-60, "hard")], EVAL_NOW)).toBeNull();
  });

  it("surtout « Dur » : le bloc suivant garde la durée du précédent", () => {
    const req = { kind: "focus" as const, focus: "flat" as const, weeks: 6, availability: { weekdays: [2, 4, 6], minutes: 90, target: 3 }, blockIndex: 1 };
    const avg = (p: ReturnType<typeof buildProgram>) => {
      if (p.status !== "ok") throw new Error("programme attendu");
      // Sans la 1re semaine : sa première séance suit déjà la règle « Dur » du jour.
      const all = p.weeks.slice(1, 5).flatMap((w) => w.days.flatMap((d) => (d.kind === "session" ? [d.suggestion.durationMin] : [])));
      return all.reduce((a, b) => a + b, 0) / all.length;
    };
    const plain = avg(buildProgram(baseContext({ sessions: [] }), req));
    const hard = avg(buildProgram(baseContext({ sessions: [], feels: [feel(-2, "hard"), feel(-5, "hard")] }), req));
    expect(hard).toBeLessThan(plain);
  });
});

describe("« Et {cheval}, après la séance ? » (audit du 2026-12-13)", () => {
  const after = (n: number, state: "fit" | "stiff" | "tired" | "lame") => ({ date: day(n), state });
  it("se garde avec le ressenti du jour, sans l'écraser", () => {
    const m = withHorseAfter(withFeel({}, "h1", "hard", day(0)), "h1", "stiff", day(0));
    expect(feelsOf(m, "h1")).toHaveLength(1);
    expect(horseAfterOf(m, "h1")[0].state).toBe("stiff");
    const again = withFeel(m, "h1", "easy", day(0));
    expect(horseAfterOf(again, "h1")[0].state).toBe("stiff");
  });
  it("raide ou fatigué : le lendemain seulement ; il boite : 3 jours ; en forme : rien", () => {
    expect(horseAfterForNext([after(0, "stiff")], day(1))).toEqual({ state: "stiff", daysAgo: 1 });
    expect(horseAfterForNext([after(0, "stiff")], day(2))).toBeNull();
    expect(horseAfterForNext([after(0, "lame")], day(3))).toEqual({ state: "lame", daysAgo: 3 });
    expect(horseAfterForNext([after(0, "lame")], day(4))).toBeNull();
    expect(horseAfterForNext([after(0, "lame"), after(1, "fit")], day(2))).toBeNull();
    // Jamais pour le jour même : c'est le « Comment va … » du matin.
    expect(horseAfterForNext([after(0, "lame")], day(0))).toBeNull();
  });
  it("il boitait : pas de séance ; raide : séance légère ; le « Comment va … » du jour l'emporte", () => {
    const lame = buildConstraints(buildCoachFacts({ ...baseContext(), horseAfter: [after(-1, "lame")] }));
    expect(lame.restRequired).toBe(true);
    expect(lame.rules.map((r) => r.code)).toContain("after_lame");
    const stiff = buildConstraints(buildCoachFacts({ ...baseContext(), horseAfter: [after(-1, "stiff")] }));
    expect(stiff.maxIntensity).toBe("LOW");
    expect(stiff.maxDurationMin).toBeLessThanOrEqual(30);
    const fitToday = buildConstraints(buildCoachFacts({ ...baseContext(), horseAfter: [after(-1, "lame")], checkIn: { date: EVAL_NOW, state: "fit" } }));
    expect(fitToday.rules.map((r) => r.code)).not.toContain("after_lame");
  });
});
