import { describe, expect, it } from "vitest";
import { mergeWeek, weekPlan, weekRequestBody, type WeekPlanDay } from "@/coach/weekPlan";
import { EVAL_NOW, baseContext } from "@/coach/eval/scenarios";
import { addDays, isHard, MAX_HARD_SESSIONS_3D } from "@/coach/facts";
import { SESSION_TYPE_INFO } from "@/coach/exerciseLibrary";

// EVAL_NOW : mercredi 28 octobre 2026, 10 h. Semaine du lundi 26.
const MONDAY = new Date(2026, 9, 26);
const d = (offset: number) => addDays(EVAL_NOW, offset);
const ALL_DAYS = [1, 2, 3, 4, 5, 6, 7];

const sessionsOf = (days: WeekPlanDay[]) => days.filter((x) => x.kind === "session");

describe("weekPlan (la semaine préparée pour le cheval)", () => {
  it("semaine ordinaire : la séance de mardi compte, 2 de plus étalées, avec leurs exercices", () => {
    const plan = weekPlan(baseContext(), { weekStart: MONDAY, availability: { weekdays: ALL_DAYS, minutes: 60, target: 3 } });
    expect(plan.status).toBe("ok");
    if (plan.status !== "ok") return;
    expect(plan.days).toHaveLength(7);
    const s = sessionsOf(plan.days);
    expect(s.map((x) => x.date.getDate())).toEqual([28, 1]);
    for (const x of s) {
      if (x.kind !== "session") continue;
      expect(x.suggestion.exerciseIds.length).toBeGreaterThan(0);
      expect(x.suggestion.durationMin).toBeLessThanOrEqual(60);
    }
    // Lundi et mardi sont passés : jamais proposés.
    expect(plan.days.slice(0, 2).every((x) => x.kind === "past")).toBe(true);
  });

  it("varie les séances d'un jour à l'autre", () => {
    const plan = weekPlan(baseContext({ sessions: [] }), { weekStart: MONDAY, availability: { weekdays: ALL_DAYS, minutes: 60, target: 3 } });
    if (plan.status !== "ok") throw new Error("plan attendu");
    const types = sessionsOf(plan.days).map((x) => (x.kind === "session" ? x.suggestion.sessionType : null));
    expect(new Set(types).size).toBeGreaterThan(1);
  });

  it("seulement les jours où le cavalier peut monter, et sa durée", () => {
    const plan = weekPlan(baseContext({ sessions: [] }), { weekStart: MONDAY, availability: { weekdays: [6, 7], minutes: 30, target: 3 } });
    if (plan.status !== "ok") throw new Error("plan attendu");
    const s = sessionsOf(plan.days);
    expect(s.map((x) => x.date.getDay())).toEqual([6, 0]);
    expect(s.every((x) => x.kind === "session" && x.suggestion.durationMin <= 30)).toBe(true);
  });

  it("cheval blessé en cours de soins : aucun plan, le vétérinaire décide", () => {
    const plan = weekPlan(baseContext({}, { injuries: [{ type: "Tendinite", recoveryStatus: "IN_PROGRESS", occurredAt: d(-10) }] as never }), {
      weekStart: MONDAY,
      availability: { weekdays: ALL_DAYS, minutes: 60, target: 3 },
    });
    expect(plan.status).toBe("vet");
  });

  it("cheval au repos : aucun plan, son carnet reste à jour", () => {
    const plan = weekPlan(baseContext({}, { fitnessLevel: "RESTING" }), {
      weekStart: MONDAY,
      availability: { weekdays: ALL_DAYS, minutes: 60, target: 3 },
    });
    expect(plan.status).toBe("pause");
  });

  it("concours samedi : le jour du concours, rien en plus ; la veille, séance légère", () => {
    const ctx = baseContext({ sessions: [], appointments: [{ type: "concours", date: d(3), nextDueDate: null }] });
    const plan = weekPlan(ctx, { weekStart: MONDAY, availability: { weekdays: ALL_DAYS, minutes: 60, target: 3 } });
    if (plan.status !== "ok") throw new Error("plan attendu");
    expect(plan.days.find((x) => x.date.getDate() === 31)!.kind).toBe("competition");
    const fri = plan.days.find((x) => x.date.getDate() === 30)!;
    expect(fri.kind).toBe("session");
    if (fri.kind === "session") expect(fri.suggestion.intensity).toBe("LOW");
  });

  it("gel annoncé jeudi : ni saut, ni barres, ni sortie ce jour-là", () => {
    const ctx = baseContext({
      forecast: [0, 1, 2].map((i) => ({ date: d(i), tempMinC: i === 1 ? -4 : 7, tempMaxC: i === 1 ? 1 : 15, code: 2, label: "" })),
    });
    const plan = weekPlan({ ...ctx, sessions: [] }, { weekStart: MONDAY, availability: { weekdays: [4], minutes: 60, target: 1 } });
    if (plan.status !== "ok") throw new Error("plan attendu");
    const thu = plan.days.find((x) => x.date.getDate() === 29)!;
    if (thu.kind === "session") {
      const info = SESSION_TYPE_INFO[thu.suggestion.sessionType!];
      expect(info.impact || info.outdoor).toBe(false);
    }
  });

  it("5 séances visées : jamais plus de 2 séances éprouvantes sur 3 jours", () => {
    const ctx = baseContext({ sessions: [] }, { discipline: "SHOW_JUMPING" });
    const plan = weekPlan(ctx, { weekStart: MONDAY, availability: { weekdays: ALL_DAYS, minutes: 90, target: 5 } });
    if (plan.status !== "ok") throw new Error("plan attendu");
    const hard = plan.days.map((x) =>
      x.kind === "session"
        ? isHard({ activityType: SESSION_TYPE_INFO[x.suggestion.sessionType!].activity, intensity: x.suggestion.intensity.toLowerCase() as "low", durationMinutes: x.suggestion.durationMin })
        : false
    );
    for (let i = 0; i + 3 <= hard.length; i++) expect(hard.slice(i, i + 3).filter(Boolean).length).toBeLessThanOrEqual(MAX_HARD_SESSIONS_3D);
  });

  it("une séance déjà prévue compte : jamais en double, l'objectif est réduit d'autant", () => {
    const ctx = baseContext({
      sessions: [{ date: d(1), activityType: "balade", durationMinutes: 60, intensity: "low", completed: false }],
    });
    const plan = weekPlan(ctx, { weekStart: MONDAY, availability: { weekdays: ALL_DAYS, minutes: 60, target: 3 } });
    if (plan.status !== "ok") throw new Error("plan attendu");
    expect(plan.days.find((x) => x.date.getDate() === 29)!.kind).toBe("planned");
    expect(sessionsOf(plan.days)).toHaveLength(2);
  });

  it("semaine déjà finie (dimanche soir) : rien à proposer, sans erreur", () => {
    const plan = weekPlan(baseContext({ now: new Date(2026, 10, 1, 21) }), {
      weekStart: MONDAY,
      availability: { weekdays: ALL_DAYS, minutes: 60, target: 3 },
    });
    if (plan.status !== "ok") throw new Error("plan attendu");
    expect(sessionsOf(plan.days)).toHaveLength(0);
  });
});

describe("semaine composée par le coach (Premium) : requête et fusion", () => {
  const plan = () => {
    const p = weekPlan(baseContext({ sessions: [] }), { weekStart: MONDAY, availability: { weekdays: ALL_DAYS, minutes: 60, target: 3 } });
    if (p.status !== "ok") throw new Error("plan attendu");
    return p;
  };

  it("la requête porte chaque jour de séance avec SES contraintes, et les exercices autorisés", () => {
    const body = weekRequestBody(plan(), { horseId: "h1", lang: "fr", weekStart: MONDAY });
    expect(body.days.map((d) => d.targetDate)).toEqual(["2026-10-28", "2026-10-30", "2026-11-01"]);
    expect(body.days.every((d) => d.constraints.allowedTypes.length > 0)).toBe(true);
    const ids = new Set(body.allowedExercises.map((e) => e.id));
    expect(body.days.every((d) => d.fallback.exerciseIds.every((id) => ids.has(id)))).toBe(true);
    expect(body.weekStart).toBe("2026-10-26");
    // Rien qui identifie le cheval dans les faits envoyés.
    expect(JSON.stringify(body.facts)).not.toMatch(/Éclair|Ulysse/);
  });

  it("fusion : les jours du coach remplacent ceux du code, le reste ne bouge pas", () => {
    const p = plan();
    const first = p.days.find((d) => d.kind === "session");
    if (first?.kind !== "session") throw new Error("séance attendue");
    const ai = { ...first.suggestion, reason: "Choisi par le coach.", source: "ai" as const };
    const merged = mergeWeek(p, [ai]);
    const after = merged.days.find((d) => d.date.getTime() === first.date.getTime());
    expect(after?.kind === "session" && after.suggestion.reason).toBe("Choisi par le coach.");
    expect(merged.days.filter((d) => d.kind === "session").length).toBe(p.days.filter((d) => d.kind === "session").length);
  });

  it("un jour « repos » du coach ne remplace pas une séance (les jours restent ceux du code)", () => {
    const p = plan();
    const first = p.days.find((d) => d.kind === "session");
    if (first?.kind !== "session") throw new Error("séance attendue");
    const merged = mergeWeek(p, [{ ...first.suggestion, rest: true, sessionType: null, source: "ai" }]);
    expect(merged.days.find((d) => d.date.getTime() === first.date.getTime())?.kind).toBe("session");
  });
});

describe("« Ce qui a coincé ? » guide la semaine du coach", () => {
  it("les séances choisissent d'abord les exercices de la compétence, sans changer les jours ni les types", async () => {
    const { exerciseHasSkill } = await import("@/coach/exerciseSkills");
    const avail = { availability: { weekdays: ALL_DAYS, minutes: 60, target: 4 }, weekStart: MONDAY };
    const without = weekPlan(baseContext({ sessions: [] }), avail);
    const withSkill = weekPlan(baseContext({ sessions: [], workOn: "transitions" }), avail);
    if (without.status !== "ok" || withSkill.status !== "ok") throw new Error("plan attendu");
    const ids = (p: typeof without) => (p.status === "ok" ? sessionsOf(p.days).flatMap((x) => (x.kind === "session" ? x.suggestion.exerciseIds : [])) : []);
    const count = (p: typeof without) => ids(p).filter((id) => exerciseHasSkill(id, "transitions")).length;
    const types = (p: typeof without) => (p.status === "ok" ? sessionsOf(p.days).map((x) => (x.kind === "session" ? x.suggestion.sessionType : null)) : []);
    expect(types(withSkill)).toEqual(types(without));
    expect(count(withSkill)).toBeGreaterThan(count(without));
  });
});
