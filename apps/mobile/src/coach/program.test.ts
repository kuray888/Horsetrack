import { describe, expect, it } from "vitest";
import { buildProgram, typicalSessionsPerWeek, capWeeklyLoad, checklistReminders, competitionChecklist, possibleFocuses, weekMinutes, type ProgramWeek } from "@/coach/program";
import { EVAL_NOW, baseContext } from "@/coach/eval/scenarios";
import { addDays, dayDiff, startOfDay } from "@/coach/facts";
import { SESSION_META } from "@/lib/sessionContent";
import { composeExercises } from "@/coach/suggestion";
import { exerciseById } from "@/coach/exerciseLibrary";
import type { SessionType } from "@/lib/sessionContent";
import type { WeekPlanDay } from "@/coach/weekPlan";

const exerciseExists = (type: string, v: number) => v < SESSION_META[type as SessionType].exerciseVariants.length;

// EVAL_NOW : mercredi 28 octobre 2026, 10 h.
const ALL = { weekdays: [1, 2, 3, 4, 5, 6, 7], minutes: 60, target: 3 };
const sessions = (w: ProgramWeek) => w.days.filter((d): d is Extract<WeekPlanDay, { kind: "session" }> => d.kind === "session");
const COMPETITION = new Date(2026, 10, 28); // samedi 28 novembre

describe("programme jusqu'à un concours (« concours le 28 novembre »)", () => {
  const ctx = baseContext({ sessions: [] }, { discipline: "SHOW_JUMPING" });
  const program = buildProgram(ctx, { kind: "competition", competitionDate: COMPETITION, availability: ALL });
  if (program.status !== "ok") throw new Error("programme attendu");

  it("de cette semaine à la semaine après le concours, phase par phase", () => {
    expect(program.weeks.map((w) => w.weekStart.getDate())).toEqual([26, 2, 9, 16, 23, 30]);
    expect(program.weeks.map((w) => w.phase.id)).toEqual(["base", "specific", "specific", "sharpen", "competition", "recovery"]);
  });

  it("le jour du concours n'a pas de séance ; la veille, une détente courte", () => {
    const week = program.weeks[4];
    expect(week.days.find((d) => dayDiff(d.date, COMPETITION) === 0)?.kind).toBe("competition");
    const eve = sessions(week).find((d) => dayDiff(d.date, COMPETITION) === -1);
    if (eve) expect(eve.suggestion.durationMin).toBeLessThanOrEqual(40);
  });

  it("la semaine du concours et la suivante restent légères ; jamais plus que les jours voulus", () => {
    for (const w of program.weeks.slice(4)) for (const s of sessions(w)) expect(s.suggestion.intensity).not.toBe("HIGH");
    for (const s of sessions(program.weeks[5])) expect(s.suggestion.sessionType).not.toBe("OBSTACLE");
    for (const w of program.weeks) expect(sessions(w).length).toBeLessThanOrEqual(3);
  });

  it("des séances propres à sa discipline pendant la préparation", () => {
    const types = program.weeks.slice(0, 4).flatMap((w) => sessions(w).map((s) => s.suggestion.sessionType));
    expect(types.some((t) => t === "OBSTACLE" || t === "BARRES_AU_SOL")).toBe(true);
  });

  it("concours dans plus de 12 semaines : la préparation commence 12 semaines avant", () => {
    const far = buildProgram(ctx, { kind: "competition", competitionDate: addDays(EVAL_NOW, 200), availability: ALL });
    if (far.status !== "ok") throw new Error("programme attendu");
    expect(dayDiff(far.weeks[0].weekStart, addDays(EVAL_NOW, 200))).toBeLessThanOrEqual(12 * 7 + 6);
    expect(far.weeks.length).toBeLessThanOrEqual(14);
  });

  it("cheval blessé : pas de programme, le vétérinaire décide", () => {
    const hurt = baseContext({}, { injuries: [{ type: "Tendon", recoveryStatus: "IN_PROGRESS", occurredAt: addDays(EVAL_NOW, -3) }] as never });
    expect(buildProgram(hurt, { kind: "competition", competitionDate: COMPETITION, availability: ALL }).status).toBe("vet");
  });
});

describe("check-list du concours", () => {
  it("datée, dans l'ordre, du vaccin au lendemain ; les étapes passées sont dites passées", () => {
    const list = competitionChecklist(COMPETITION, EVAL_NOW);
    expect(list.map((i) => i.id)).toEqual(["entry", "vaccine", "farrier", "gear", "eve", "after"]);
    expect(list.every((i, k) => k === 0 || i.date >= list[k - 1].date)).toBe(true);
    expect(list.find((i) => i.id === "eve")?.date.getDate()).toBe(27);
    const late = competitionChecklist(COMPETITION, new Date(2026, 10, 25));
    expect(late.find((i) => i.id === "entry")?.past).toBe(true);
    expect(late.find((i) => i.id === "eve")?.past).toBe(false);
  });
});

describe("programme de reprise et de remise en confiance", () => {
  const ctx = baseContext({ sessions: [] }, { fitnessLevel: "REOPENING" });
  const program = buildProgram(ctx, { kind: "reprise", weeks: 4, availability: ALL });
  if (program.status !== "ok") throw new Error("programme attendu");

  it("autant de semaines que prévu, de la plus douce à la plus proche du travail habituel", () => {
    expect(program.weeks).toHaveLength(4);
    expect(program.weeks[0].phase.id).toBe("walk");
    expect(program.weeks[3].phase.id).toBe("back");
  });

  it("1re semaine : à pied et au pas, légère, 30 min au plus", () => {
    for (const s of sessions(program.weeks[0])) {
      expect(["TRAVAIL_A_PIED", "ASSOUPLISSEMENT", "RECUPERATION"]).toContain(s.suggestion.sessionType);
      expect(s.suggestion.intensity).toBe("LOW");
      expect(s.suggestion.durationMin).toBeLessThanOrEqual(30);
    }
  });

  it("chaque semaine commence par une séance à pied (confiance), jamais d'obstacle, 45 min au plus", () => {
    for (const w of program.weeks) {
      const s = sessions(w);
      if (s.length) expect(s[0].suggestion.sessionType).toBe("TRAVAIL_A_PIED");
      for (const x of s) {
        expect(x.suggestion.sessionType).not.toBe("OBSTACLE");
        expect(x.suggestion.durationMin).toBeLessThanOrEqual(45);
      }
    }
  });
});

describe("reprise déjà commencée, concours avec peu de jours", () => {
  it("ouverte 2 semaines après le début d'une reprise de 4 semaines : on en est au trot, 2 semaines restent", () => {
    const ctx = baseContext({ sessions: [] }, { fitnessLevel: "REOPENING" });
    const p = buildProgram(ctx, { kind: "reprise", weeks: 4, elapsedWeeks: 2, availability: ALL });
    if (p.status !== "ok") throw new Error("programme attendu");
    expect(p.weeks.map((w) => w.phase.id)).toEqual(["trot", "back"]);
  });

  it("une seule séance la semaine du concours : c'est la détente de la veille", () => {
    const ctx = baseContext({ sessions: [] }, { discipline: "SHOW_JUMPING" });
    const p = buildProgram(ctx, { kind: "competition", competitionDate: COMPETITION, availability: { ...ALL, target: 1 } });
    if (p.status !== "ok") throw new Error("programme attendu");
    const week = p.weeks.find((w) => w.phase.id === "competition")!;
    const s = sessions(week);
    expect(s).toHaveLength(1);
    expect(dayDiff(s[0].date, COMPETITION)).toBe(1);
    expect(s[0].suggestion.durationMin).toBeLessThanOrEqual(40);
  });
});


describe("rappels de la check-list du concours (demandés par le cavalier)", () => {
  it("un rappel à 9 h chaque jour d'étape encore à venir, au nom du cheval", () => {
    const list = competitionChecklist(COMPETITION, new Date(2026, 10, 25, 12));
    const r = checklistReminders(list, "Recette", new Date(2026, 10, 25, 12));
    expect(r.map((x) => x.at.getDate())).toEqual([27, 29]);
    expect(r[0].at.getHours()).toBe(9);
    expect(r.every((x) => x.title.includes("Recette"))).toBe(true);
  });
  it("le jour même après 9 h : pas de rappel pour aujourd'hui", () => {
    const list = competitionChecklist(COMPETITION, new Date(2026, 10, 27, 10));
    expect(checklistReminders(list, "Recette", new Date(2026, 10, 27, 10)).map((x) => x.at.getDate())).toEqual([29]);
  });
});

describe("programme de remise en forme (sans échéance)", () => {
  const ctx = baseContext({ sessions: [] }, { discipline: "SHOW_JUMPING" });
  const program = buildProgram(ctx, { kind: "fitness", weeks: 6, availability: ALL });
  if (program.status !== "ok") throw new Error("programme attendu");

  it("6 semaines à partir de cette semaine, de plus en plus soutenues, la dernière plus légère", () => {
    expect(program.weeks).toHaveLength(6);
    expect(program.weeks.map((w) => w.phase.id)).toEqual(["fit_start", "fit_start", "fit_build", "fit_build", "fit_hold", "breath"]);
  });
  it("le début est doux : jamais soutenu, 40 min au plus", () => {
    for (const w of program.weeks.slice(0, 2)) for (const s of sessions(w)) {
      expect(s.suggestion.intensity).not.toBe("HIGH");
      expect(s.suggestion.durationMin).toBeLessThanOrEqual(40);
    }
  });
  it("aucune check-list (pas de date) et jamais plus que les jours voulus", () => {
    expect(program.checklist).toEqual([]);
    for (const w of program.weeks) expect(sessions(w).length).toBeLessThanOrEqual(3);
  });
  it("blessé : pas de programme, le vétérinaire décide", () => {
    const hurt = baseContext({ sessions: [] }, { discipline: "SHOW_JUMPING", injuries: [{ recoveryStatus: "IN_PROGRESS" } as never] });
    expect(buildProgram(hurt, { kind: "fitness", weeks: 6, availability: ALL }).status).toBe("vet");
  });
});

describe("programme pour progresser sur un axe (plat, obstacles, extérieur)", () => {
  const ctx = baseContext({ sessions: [] }, { discipline: "SHOW_JUMPING" });
  const build = (focus: "flat" | "obstacles" | "outdoor") => {
    const p = buildProgram(ctx, { kind: "focus", focus, weeks: 6, availability: ALL });
    if (p.status !== "ok") throw new Error("programme attendu");
    return p;
  };

  it("à une séance par semaine, chaque séance sert l'axe choisi (jamais du travail à pied pour « le plat »)", () => {
    const one = { weekdays: [1, 3, 5], minutes: 45, target: 1 };
    const core = { flat: ["DRESSAGE_BASICS", "ASSOUPLISSEMENT"], obstacles: ["OBSTACLE", "BARRES_AU_SOL"], outdoor: ["SORTIE_EXTERIEURE", "RENFORCEMENT"] };
    for (const focus of ["flat", "obstacles", "outdoor"] as const) {
      const p = buildProgram(ctx, { kind: "focus", focus, weeks: 6, availability: one });
      if (p.status !== "ok") throw new Error("programme attendu");
      for (const w of p.weeks) for (const s of sessions(w)) expect(core[focus]).toContain(s.suggestion.sessionType);
    }
  });

  it("6 semaines : bases, travail ciblé, puis une semaine de souffle", () => {
    expect(build("flat").weeks.map((w) => w.phase.id)).toEqual(["focus_base", "focus_base", "focus_work", "focus_work", "focus_work", "breath"]);
  });
  it("le plat ne propose ni obstacle ni sortie ; les obstacles restent dans leur axe", () => {
    const types = (f: "flat" | "obstacles" | "outdoor") => build(f).weeks.flatMap((w) => sessions(w).map((s) => s.suggestion.sessionType));
    expect(types("flat")).not.toContain("OBSTACLE");
    expect(types("flat")).not.toContain("SORTIE_EXTERIEURE");
    expect(types("obstacles").every((t) => ["OBSTACLE", "BARRES_AU_SOL", "DRESSAGE_BASICS", "ASSOUPLISSEMENT", "RECUPERATION"].includes(t as string))).toBe(true);
    expect(types("outdoor")).not.toContain("OBSTACLE");
  });
  it("la semaine de souffle est légère", () => {
    for (const s of sessions(build("flat").weeks[5])) {
      expect(s.suggestion.intensity).not.toBe("HIGH");
      expect(s.suggestion.durationMin).toBeLessThanOrEqual(40);
    }
  });
});

describe("un bloc ne ressemble pas au précédent", () => {
  const ctx = baseContext({ sessions: [] }, { discipline: "SHOW_JUMPING" });
  const build = (extra: { blockIndex?: number; avoidExerciseIds?: string[] }) => {
    const p = buildProgram(ctx, { kind: "focus", focus: "flat", weeks: 6, availability: ALL, ...extra });
    if (p.status !== "ok") throw new Error("programme attendu");
    return p;
  };
  const sessionsOf = (p: ReturnType<typeof build>) => p.weeks.flatMap((w) => sessions(w));
  const variantKey = (id: string) => id.split(".").slice(0, 2).join(".");

  it("les exercices du bloc précédent sont renouvelés quand une autre variante existe", () => {
    const first = build({});
    const used = first.weeks.flatMap((w) => sessions(w)).flatMap((s) => s.suggestion.exerciseIds);
    const avoided = new Set(used.map(variantKey));
    const second = build({ blockIndex: 1, avoidExerciseIds: used });
    const reused = sessionsOf(second).filter((s) => {
      const type = s.suggestion.sessionType!;
      const key = variantKey(s.suggestion.exerciseIds[0]);
      const hasOther = [...Array(8).keys()].some((v) => !avoided.has(`${type}.${v}`) && exerciseExists(type, v));
      return hasOther && avoided.has(key);
    });
    expect(reused).toEqual([]);
    expect(sessionsOf(second).map((s) => s.suggestion.exerciseIds.join())).not.toEqual(sessionsOf(first).map((s) => s.suggestion.exerciseIds.join()));
  });

  it("chaque bloc monte un peu la durée, sans jamais dépasser le temps voulu ni la limite de la séance", () => {
    const avg = (p: ReturnType<typeof build>) => {
      const l = sessionsOf(p).filter((s) => s.suggestion.intensity !== "HIGH");
      return l.reduce((a, s) => a + s.suggestion.durationMin, 0) / Math.max(1, l.length);
    };
    expect(avg(build({ blockIndex: 2 }))).toBeGreaterThanOrEqual(avg(build({})));
    for (const s of sessionsOf(build({ blockIndex: 5 }))) expect(s.suggestion.durationMin).toBeLessThanOrEqual(ALL.minutes);
    // La semaine de souffle reste courte, même au 3e bloc.
    for (const s of sessions(build({ blockIndex: 3 }).weeks[5])) expect(s.suggestion.durationMin).toBeLessThanOrEqual(40);
  });
});

describe("les exercices tournent d'une semaine à l'autre", () => {
  // Bug : la variante dépendait du nombre de séances des 28 derniers jours ;
  // à rythme régulier ce nombre ne bouge plus, et la même variante revenait
  // chaque semaine jusqu'à la fin du bloc.
  it("à rythme régulier, un même type ne reprend pas la même variante la semaine suivante", () => {
    const ctx = baseContext({}, { discipline: "DRESSAGE" });
    for (const availability of [{ weekdays: [3, 7], minutes: 30, target: 2 }, { weekdays: [2, 4, 6], minutes: 60, target: 3 }]) {
      const p = buildProgram(ctx, { kind: "focus", focus: "flat", weeks: 6, availability });
      if (p.status !== "ok") throw new Error("programme attendu");
      const byType = new Map<string, string[]>();
      for (const w of p.weeks) {
        const seen = new Set<string>();
        for (const s of sessions(w)) {
          const type = s.suggestion.sessionType!;
          if (seen.has(type)) continue;
          seen.add(type);
          byType.set(type, [...(byType.get(type) ?? []), s.suggestion.exerciseIds[0].split(".")[1]]);
        }
      }
      for (const [, variants] of byType) for (let i = 1; i < variants.length; i++) expect(variants[i]).not.toBe(variants[i - 1]);
    }
  });
});

describe("des séances qui se renouvellent vraiment", () => {
  // Avant : une séance reprenait une des 4 variantes entières ; trois blocs de
  // suite ne comptaient que 4 séances différentes par type.
  const body = (ids: readonly string[]) => ids.filter((id) => !id.endsWith(".0") && !id.endsWith(".3")).join("+");
  // Comme dans l'app (programHistory.ts, blockOptionsFor) : chaque bloc
  // connaît les exercices du précédent.
  const previousIds: string[][] = [];
  const blockBodies = (blockIndex: number) => {
    const ctx = baseContext({ now: addDays(EVAL_NOW, blockIndex * 42) }, { discipline: "DRESSAGE" });
    const avoidExerciseIds = previousIds[blockIndex - 1] ?? [];
    const p = buildProgram(ctx, { kind: "focus", focus: "flat", weeks: 6, availability: { weekdays: [2, 4, 6], minutes: 45, target: 3 }, blockIndex, avoidExerciseIds });
    if (p.status === "ok") previousIds[blockIndex] = p.weeks.flatMap((w) => sessions(w).flatMap((s) => s.suggestion.exerciseIds));
    if (p.status !== "ok") throw new Error("programme attendu");
    return p.weeks.flatMap((w) => sessions(w).map((s) => ({ type: s.suggestion.sessionType!, body: body(s.suggestion.exerciseIds), retest: !!s.suggestion.retest })));
  };

  it("dans un bloc de 6 semaines, un même type ne refait jamais le même corps de séance, sauf la reprise annoncée", () => {
    const byType = new Map<string, string[]>();
    for (const s of blockBodies(0).filter((x) => !x.retest)) byType.set(s.type, [...(byType.get(s.type) ?? []), s.body]);
    for (const [, bodies] of byType) expect(new Set(bodies).size).toBe(bodies.length);
  });

  it("progression visible : l'avant-dernière semaine reprend une fois le corps d'une séance de la semaine 1", () => {
    const ctx = baseContext({}, { discipline: "DRESSAGE" });
    const p = buildProgram(ctx, { kind: "focus", focus: "flat", weeks: 6, availability: { weekdays: [2, 4, 6], minutes: 45, target: 3 } });
    if (p.status !== "ok") throw new Error("programme attendu");
    const retests = p.weeks.flatMap((w, i) => sessions(w).filter((s) => s.suggestion.retest).map((s) => ({ week: i, s })));
    expect(retests).toHaveLength(1);
    expect(retests[0].week).toBe(4);
    const r = retests[0].s.suggestion;
    const first = sessions(p.weeks[0]).find((s) => s.suggestion.sessionType === r.sessionType)!;
    expect(body(r.exerciseIds)).toBe(body(first.suggestion.exerciseIds));
    expect(r.reason).toContain("semaine 1");
    // Une séance montée plutôt que le travail à pied.
    expect(r.sessionType).not.toBe("TRAVAIL_A_PIED");
    // Pas de reprise dans un programme de concours (sa fin est le concours).
    const comp = buildProgram(baseContext({ sessions: [] }, { discipline: "SHOW_JUMPING" }), { kind: "competition", competitionDate: COMPETITION, availability: ALL });
    if (comp.status === "ok") expect(comp.weeks.flatMap(sessions).some((s) => s.suggestion.retest)).toBe(false);
  });

  it("sur trois blocs de suite, bien plus de 4 séances différentes par type", () => {
    const all = [0, 1, 2].flatMap(blockBodies);
    const perType = new Map<string, Set<string>>();
    for (const s of all) perType.set(s.type, (perType.get(s.type) ?? new Set()).add(s.body));
    for (const [, bodies] of perType) expect(bodies.size).toBeGreaterThanOrEqual(12);
  });

  it("chaque partie garde sa phase : échauffement, deux exercices, retour au calme", () => {
    for (let cycle = 0; cycle < 20; cycle++)
      for (const used of [0, 1]) {
        const ids = composeExercises("OBSTACLE", cycle, used);
        expect(ids.map((id) => exerciseById(id)?.phase)).toEqual(["ECHAUFFEMENT", "CORPS_DE_SEANCE", "CORPS_DE_SEANCE", "RETOUR_AU_CALME"]);
      }
  });

  it("une séance par semaine : aucun exercice du corps ne revient la semaine suivante, 16 combinaisons avant qu'une revienne", () => {
    const weeks = Array.from({ length: 16 }, (_, w) => composeExercises("DRESSAGE_BASICS", w));
    for (let w = 1; w < weeks.length; w++) expect(weeks[w].slice(1, 3).some((id) => weeks[w - 1].includes(id))).toBe(false);
    expect(new Set(weeks.map((ids) => ids.slice(1, 3).join("+"))).size).toBe(16);
  });
});

describe("seulement les programmes possibles pour ce cheval", () => {
  it("tout est possible pour un cheval de CSO bien équipé", () => {
    expect(possibleFocuses(baseContext({}, { discipline: "SHOW_JUMPING" }))).toEqual(["flat", "obstacles", "outdoor", "groundwork"]);
  });
  it("ni barres ni obstacles : pas de programme « obstacles » ; sans chemins, pas d'« extérieur »", () => {
    const ctx = baseContext({ grounds: { poles: false, jumps: false, trails: false } }, { discipline: "SHOW_JUMPING" });
    expect(possibleFocuses(ctx)).toEqual(["flat", "groundwork"]);
  });
  it("l'état du jour ne retire rien : il boite aujourd'hui, les programmes restent proposés", () => {
    const ctx = baseContext({ checkIn: { date: EVAL_NOW, state: "lame" } }, { discipline: "SHOW_JUMPING" });
    expect(possibleFocuses(ctx)).toContain("obstacles");
  });
});

describe("le contenu tient la promesse du titre", () => {
  const pro = baseContext({ rider: { level: "PRO", goal: "COMPETE", discipline: "SHOW_JUMPING" } }, { discipline: "SHOW_JUMPING", level: "PRO" });
  const avail = { weekdays: [2, 4, 6], minutes: 60, target: 3 };
  const all = (p: ReturnType<typeof buildProgram>) => (p.status === "ok" ? p.weeks.flatMap((w) => sessions(w)) : []);
  it("« Remise en forme » n'est jamais soutenue, même pour un cheval de CSO en forme", () => {
    const list = all(buildProgram(pro, { kind: "fitness", weeks: 6, availability: avail }));
    expect(list.length).toBeGreaterThan(0);
    for (const s of list) expect(s.suggestion.intensity).not.toBe("HIGH");
  });
  it("« Progresser : le plat » ne contient pas de travail en côte", () => {
    const list = all(buildProgram(pro, { kind: "focus", focus: "flat", weeks: 6, availability: { weekdays: [3, 7], minutes: 30, target: 2 } }));
    expect(list.length).toBeGreaterThan(0);
    for (const s of list) expect(s.suggestion.sessionType).not.toBe("RENFORCEMENT");
  });
});

describe("un programme ne commence pas par une semaine vide", () => {
  // Bug vu sur simulateur : commencé un vendredi avec 1 séance par semaine déjà
  // faite, la 1re des 6 semaines n'avait aucune séance.
  it("plus aucun jour possible cette semaine : il commence lundi prochain", () => {
    const ctx = baseContext({}, { discipline: "DRESSAGE" }); // mercredi 28 octobre
    const p = buildProgram(ctx, { kind: "fitness", weeks: 6, availability: { weekdays: [1], minutes: 45, target: 1 } });
    if (p.status !== "ok") throw new Error("programme attendu");
    expect(p.weeks[0].weekStart.getDate()).toBe(2);
    expect(p.weeks).toHaveLength(6);
    expect(sessions(p.weeks[0]).length).toBe(1);
  });
  it("un jour encore possible cette semaine : il commence cette semaine", () => {
    const ctx = baseContext({ sessions: [] }, { discipline: "DRESSAGE" });
    const p = buildProgram(ctx, { kind: "focus", focus: "flat", weeks: 6, availability: { weekdays: [5], minutes: 45, target: 1 } });
    if (p.status !== "ok") throw new Error("programme attendu");
    expect(p.weeks[0].weekStart.getDate()).toBe(26);
  });
  // Vu sur simulateur le 13/12 : commencé un dimanche, la semaine suivante déjà
  // remplie par le planning du cavalier → « 6 semaines » mais la 1re vide, 25 séances.
  it("la semaine suivante déjà remplie par son planning : il commence encore une semaine plus tard", () => {
    const monday = new Date(2026, 10, 2);
    const planned = [0, 1, 2, 3, 4].map((i) => ({ date: new Date(2026, 10, 2 + i, 18), activityType: "dressage" as const, durationMinutes: 45, intensity: "medium" as const, completed: false }));
    const ctx = baseContext({ sessions: planned }, { discipline: "DRESSAGE" });
    const p = buildProgram({ ...ctx, now: new Date(2026, 10, 1, 22) }, { kind: "focus", focus: "flat", weeks: 6, availability: { weekdays: [1, 2, 3, 4, 5], minutes: 45, target: 3 } });
    if (p.status !== "ok") throw new Error("programme attendu");
    expect(sessions(p.weeks[0]).length).toBeGreaterThan(0);
    expect(p.weeks[0].weekStart.getTime()).toBeGreaterThan(monday.getTime());
    expect(p.weeks).toHaveLength(6);
  });
});

describe("plafond de charge : jamais plus de 10 % d'une semaine à l'autre", () => {
  const ALL = { weekdays: [1, 2, 3, 4, 5, 6, 7], minutes: 60, target: 4 };
  it("chaque semaine d'un programme reste sous la précédente + 10 %", () => {
    const ctx = baseContext({ sessions: [] }, { discipline: "SHOW_JUMPING" });
    for (const req of [
      { kind: "focus" as const, focus: "flat" as const, weeks: 8, availability: ALL },
      { kind: "fitness" as const, weeks: 8, availability: ALL },
      { kind: "focus" as const, focus: "obstacles" as const, weeks: 6, availability: ALL },
    ]) {
      const p = buildProgram(ctx, req);
      if (p.status !== "ok") throw new Error("programme attendu");
      const minutes = p.weeks.map((w) => weekMinutes(w.days));
      // Une 1re semaine commencée en cours de route n'est pas la référence : le plafond court dès la semaine pleine suivante.
      const from = startOfDay(ctx.now).getTime() > startOfDay(p.weeks[0].weekStart).getTime() ? 2 : 1;
      for (let i = from; i < minutes.length; i++) expect(minutes[i], `${req.kind} semaine ${i + 1} : ${minutes.join(", ")}`).toBeLessThanOrEqual(Math.floor(minutes[i - 1] * 1.1) || minutes[i]);
    }
  });
  it("raccourcit la plus longue séance d'abord, jamais sous 20 min", () => {
    const ctx = baseContext({ sessions: [] }, { discipline: "SHOW_JUMPING" });
    const p = buildProgram(ctx, { kind: "focus", focus: "flat", weeks: 6, availability: ALL });
    if (p.status !== "ok") throw new Error("programme attendu");
    const capped = capWeeklyLoad(p.weeks[1].days, 30);
    for (const d of capped) if (d.kind === "session" && !d.suggestion.rest) expect(d.suggestion.durationMin).toBeGreaterThanOrEqual(20);
    expect(capWeeklyLoad(p.weeks[1].days, 0)).toEqual(p.weeks[1].days);
  });
});

describe("programme commencé en milieu de semaine : la 1re semaine partielle n'écrase pas la suite", () => {
  const SUNDAY = new Date(2026, 10, 1, 10, 0); // dimanche : un seul jour reste dans la semaine 1
  const ctx = { ...baseContext({ sessions: [] }, { discipline: "DRESSAGE" }), now: SUNDAY };
  const avail = { weekdays: [1, 2, 3, 4, 5, 6, 7], minutes: 45, target: 3 };
  const build = () => {
    const p = buildProgram(ctx, { kind: "focus", focus: "flat", weeks: 6, availability: avail });
    if (p.status !== "ok") throw new Error("programme attendu");
    return p;
  };

  it("les séances des semaines pleines gardent leur durée (pas de séances de 20 min pour une semaine 1 d'un jour)", () => {
    const p = build();
    const durations = p.weeks.slice(1, 5).flatMap((w) => w.days.filter((d) => d.kind === "session" && !d.suggestion.rest).map((d) => (d as { suggestion: { durationMin: number } }).suggestion.durationMin));
    const avg = durations.reduce((a, b) => a + b, 0) / durations.length;
    expect(avg, `durées : ${durations.join(", ")}`).toBeGreaterThanOrEqual(35);
  });

  it("le plafond de +10 % court à partir de la 1re semaine pleine", () => {
    const p = build();
    const minutes = p.weeks.map((w) => weekMinutes(w.days));
    for (let i = 2; i < minutes.length; i++) expect(minutes[i], minutes.join(", ")).toBeLessThanOrEqual(Math.floor(minutes[i - 1] * 1.1) || minutes[i]);
  });
});

describe("séances par semaine affichées sur la couverture", () => {
  it("médiane : une semaine de départ partielle et une semaine de souffle ne tirent pas le chiffre", () => {
    expect(typicalSessionsPerWeek([1, 3, 3, 3, 3, 1])).toBe(3);
    expect(typicalSessionsPerWeek([2, 2, 3])).toBe(2);
    expect(typicalSessionsPerWeek([])).toBe(0);
  });
});
