import { describe, expect, it } from "vitest";
import { buildProgram } from "@/coach/program";
import { adaptBlock, blockPlannedFuture, blockProgress, blockSessionCheck, blockWeekStrip, blockState, blockSummary, blockWeeksView, programWeeksView, snapshotBlock } from "@/coach/programBlock";
import { baseContext, EVAL_NOW } from "@/coach/eval/scenarios";
import { addDays, type CoachSessionInput } from "@/coach/facts";
import { SESSION_TYPE_INFO } from "@/coach/exerciseLibrary";

// EVAL_NOW : mercredi 28 octobre 2026, 10 h ; le bloc commence le lundi 26.
const ALL = { weekdays: [1, 2, 3, 4, 5, 6, 7], minutes: 60, target: 3 };
const ctx = baseContext({ sessions: [] }, { discipline: "SHOW_JUMPING" });
const program = buildProgram(ctx, { kind: "focus", focus: "flat", weeks: 6, availability: ALL });
if (program.status !== "ok") throw new Error("programme attendu");
const block = snapshotBlock(program, { horseId: "h1", kind: "focus", focus: "flat", blockIndex: 0, avoidExerciseIds: [] });
const done = (date: Date): CoachSessionInput => ({ date, activityType: "dressage", durationMinutes: 45, intensity: "medium", completed: true });
const days = (v: ReturnType<typeof blockWeeksView>) => v.map((w) => w.sessions.map((s) => `${s.date.toDateString()} ${s.type} ${s.durationMin}`));

describe("bloc commencé : une photo, jamais recalculée à l'ouverture", () => {
  it("rouvert en 3e semaine, il montre exactement les jours du départ", () => {
    expect(days(blockWeeksView(block))).toEqual(days(programWeeksView(program)));
    expect(blockProgress(block, [], addDays(EVAL_NOW, 15)).week).toBe(3);
  });
  it("garde son rang et les exercices écartés pour refaire la suite", () => {
    const b = snapshotBlock(program, { horseId: "h1", kind: "focus", focus: "flat", blockIndex: 2, avoidExerciseIds: ["X.0.0"] });
    expect(b).toMatchObject({ blockIndex: 2, avoidExerciseIds: ["X.0.0"], status: "active", startedAt: "2026-10-26" });
  });
});

describe("progression et état", () => {
  it("séances faites sur prévues, et la dernière semaine terminée", () => {
    const p = blockProgress(block, [done(new Date(2026, 9, 27)), done(new Date(2026, 10, 3))], new Date(2026, 10, 4, 10));
    expect(p).toMatchObject({ week: 2, totalWeeks: 6, done: 2 });
    expect(p.lastWeekRatio).not.toBeNull();
  });
  it("blessé en cours : en pause ; fini après sa dernière semaine ; arrêté reste arrêté", () => {
    const hurt = baseContext({ sessions: [] }, { injuries: [{ id: "i", type: "Tendinite", occurredAt: null, recoveryStatus: "IN_PROGRESS", note: "" }] });
    expect(blockState(block, hurt, addDays(EVAL_NOW, 3))).toBe("paused");
    expect(blockState(block, ctx, addDays(EVAL_NOW, 45))).toBe("finished");
    expect(blockState({ ...block, status: "abandoned" }, ctx, EVAL_NOW)).toBe("abandoned");
  });
});

describe("adapter la suite (Premium)", () => {
  const nextWeek = new Date(2026, 10, 4, 10); // mercredi de la 2e semaine
  it("ne touche ni aux semaines passées ni à la semaine en cours", () => {
    const r = adaptBlock(block, { ...ctx, now: nextWeek }, ALL, nextWeek);
    if (r.status !== "adapted") throw new Error("adapté attendu");
    const cut = new Date(2026, 10, 9);
    const before = (b: typeof block) => (b.sessions ?? []).filter((s) => new Date(s.date) < cut).map((s) => JSON.stringify(s));
    expect(before(r.block)).toEqual(before(block));
  });
  it("semaine manquée (moins de la moitié) : la suivante reprend la phase d'avant, jamais soutenue", () => {
    const r = adaptBlock(block, { ...ctx, now: nextWeek }, ALL, nextWeek);
    if (r.status !== "adapted") throw new Error("adapté attendu");
    expect(r.held).toBe(true);
    const week3 = (r.block.sessions ?? []).filter((s) => s.date >= "2026-11-09" && s.date < "2026-11-16");
    for (const s of week3) expect(s.intensity).not.toBe("HIGH");
  });
  it("la reprise de la semaine 1 (« pour voir le progrès ») survit à l'adaptation", () => {
    expect((block.sessions ?? []).filter((s) => s.retest)).toHaveLength(1);
    const r = adaptBlock(block, { ...ctx, now: nextWeek }, ALL, nextWeek);
    if (r.status !== "adapted") throw new Error("adapté attendu");
    const retests = (r.block.sessions ?? []).filter((s) => s.retest);
    expect(retests).toHaveLength(1);
    expect(retests[0].date >= "2026-11-23" && retests[0].date < "2026-11-30").toBe(true);
    const first = (block.sessions ?? []).find((s) => s.date < "2026-11-02" && s.type === retests[0].type)!;
    expect(retests[0].exerciseIds.slice(1, -1)).toEqual(first.exerciseIds.slice(1, -1));
  });
  it("cheval blessé entre-temps : pas de suite, le vétérinaire décide", () => {
    const hurt = baseContext({ sessions: [] }, { injuries: [{ id: "i", type: "Tendinite", occurredAt: null, recoveryStatus: "IN_PROGRESS", note: "" }] });
    expect(adaptBlock(block, { ...hurt, now: nextWeek }, ALL, nextWeek).status).toBe("paused");
  });
  it("dernière semaine commencée : rien à refaire", () => {
    expect(adaptBlock(block, ctx, ALL, new Date(2026, 11, 2)).status).toBe("unchanged");
  });
});

describe("bilan du bloc", () => {
  it("séances faites pendant ses semaines seulement, minutes et semaines actives", () => {
    const s = blockSummary(block, [done(new Date(2026, 9, 27)), done(new Date(2026, 9, 29)), done(new Date(2026, 10, 10)), done(new Date(2026, 9, 1))]);
    expect(s).toMatchObject({ done: 3, minutes: 135, activeWeeks: 2, totalWeeks: 6 });
  });
});

describe("adapter un bloc déjà ajouté au planning (Premium)", () => {
  const nextWeek = new Date(2026, 10, 4, 10);
  // Les séances du bloc ont été mises au planning, pas encore faites.
  const onPlanning: CoachSessionInput[] = (block.sessions ?? []).map((s) => {
    const [y, m, d] = s.date.split("-").map(Number);
    return { date: new Date(y, m - 1, d), activityType: SESSION_TYPE_INFO[s.type].activity, durationMinutes: s.durationMin, intensity: "medium", completed: false };
  });
  const cut = new Date(2026, 10, 9);

  it("les semaines à venir gardent leurs séances (celles du bloc ne bloquent pas le calcul)", () => {
    const r = adaptBlock(block, { ...ctx, sessions: onPlanning, now: nextWeek }, ALL, nextWeek);
    if (r.status !== "adapted") throw new Error("adapté attendu");
    const future = (r.block.sessions ?? []).filter((s) => s.date >= "2026-11-09");
    expect(future.length).toBeGreaterThanOrEqual((block.sessions ?? []).filter((s) => s.date >= "2026-11-09").length - 1);
  });
  it("seules les séances du bloc à venir, pas faites, sont à remplacer ; jamais celles du cavalier", () => {
    const mine: CoachSessionInput = { date: new Date(2026, 10, 12), activityType: "balade", durationMinutes: 60, intensity: "low", completed: false };
    const doneOne = { ...onPlanning.find((s) => s.date >= cut)!, completed: true };
    const list = [...onPlanning, mine, doneOne];
    const owned = blockPlannedFuture(block, list, cut);
    expect(owned).not.toContain(mine);
    expect(owned).not.toContain(doneOne);
    expect(owned.every((s) => s.date >= cut && !s.completed)).toBe(true);
    expect(owned.length).toBe(onPlanning.filter((s) => s.date >= cut).length);
  });
});

describe("une séance du bloc revérifiée le jour même", () => {
  // Le bloc est une photo prise au départ : sans cette vérification, « il
  // boite » ou une gêne du jour laissaient la séance prévue et « Suivre pas à
  // pas » la lançait quand même.
  const today = blockWeeksView(block).flatMap((w) => w.sessions).find((s) => s.date >= new Date(2026, 9, 28))!;
  it("rien de nouveau : la séance reste telle quelle", () => {
    expect(blockSessionCheck(today, ctx).status).toBe("ok");
  });
  it("il boite aujourd'hui : pas de séance, avec la raison", () => {
    const lame = { ...ctx, checkIn: { date: today.date, state: "lame" as const } };
    const c = blockSessionCheck(today, lame);
    expect(c.status).toBe("skip");
    expect(c.status !== "ok" && c.reason).toMatch(/boite/);
  });
  it("une gêne signalée : une séance d'obstacle ne se fait pas", () => {
    const sore = { ...ctx, discomfort: { zone: "front_left" as never, days: 1 } };
    expect(blockSessionCheck({ ...today, type: "OBSTACLE", intensity: "HIGH" }, sore).status).toBe("skip");
  });
  it("raide ou fatigué : la séance reste, plus légère et plus courte", () => {
    const stiff = { ...ctx, checkIn: { date: today.date, state: "stiff" as const } };
    const c = blockSessionCheck({ ...today, type: "DRESSAGE_BASICS", intensity: "MEDIUM", durationMin: 45 }, stiff);
    expect(c).toMatchObject({ status: "lighter", maxDurationMin: 30, maxIntensity: "LOW" });
  });
});

describe("une gêne ne vaut que pendant sa durée", () => {
  it("signalée aujourd'hui : elle allège dans 10 jours, plus dans 5 semaines", () => {
    const sore = { ...ctx, discomfort: { zone: "front_left" as const, days: 1 } };
    const obstacle = { type: "OBSTACLE" as const, intensity: "HIGH" as const, durationMin: 45 };
    expect(blockSessionCheck({ ...obstacle, date: addDays(EVAL_NOW, 10) }, sore).status).toBe("skip");
    expect(blockSessionCheck({ ...obstacle, date: addDays(EVAL_NOW, 35) }, sore).status).toBe("ok");
  });
});

describe("frise des semaines du bloc", () => {
  it("active, en cours, passée sans séance (neutre) ou à venir", () => {
    // Bloc du lundi 26 octobre ; aujourd'hui mercredi 11 novembre (3e semaine).
    const strip = blockWeekStrip(block, [done(new Date(2026, 9, 27))], new Date(2026, 10, 11, 10));
    expect(strip).toEqual(["active", "quiet", "current", "upcoming", "upcoming", "upcoming"]);
  });
});

describe("audit du 2026-12-12 : bilan et séances du cavalier", () => {
  it("le bilan compte les semaines par jours : le passage à l'heure d'été ne décale rien", () => {
    const oldTz = process.env.TZ;
    process.env.TZ = "Europe/Paris";
    try {
      // Bloc commencé le lundi 22 mars 2027 ; le lundi 29 mars (après le changement d'heure) et le dimanche 4 avril sont dans la MÊME semaine.
      const b = { ...block, startedAt: "2027-03-22", weeks: 6 };
      const s = blockSummary(b, [done(new Date(2027, 2, 29, 9)), done(new Date(2027, 3, 4, 9))]);
      expect(s.activeWeeks).toBe(1);
    } finally {
      process.env.TZ = oldTz;
    }
  });
  it("le pansage n'est pas une séance faite pour le bloc", () => {
    const groom: CoachSessionInput = { ...done(new Date(2026, 9, 27)), activityType: "pansage" };
    expect(blockSummary(block, [groom]).done).toBe(0);
  });
  it("« Adapter la suite » ne remplace pas une séance du cavalier (sans la liste d'exercices du bloc)", () => {
    const first = (block.sessions ?? [])[2];
    const [y, m, d] = first.date.split("-").map(Number);
    const act = SESSION_TYPE_INFO[first.type].activity;
    const mine = { date: new Date(y, m - 1, d), activityType: act, completed: false, notes: "Ma séance à moi" };
    const fromBlock = { date: new Date(y, m - 1, d), activityType: act, completed: false, notes: "Programme : plat\n• Échauffement" };
    expect(blockPlannedFuture(block, [mine, fromBlock], new Date(2026, 9, 26))).toEqual([fromBlock]);
  });
});

describe("une gêne ne se fige pas dans toutes les semaines d'un programme", () => {
  it("bloc « obstacles » commencé avec une gêne de 2 jours : les obstacles reviennent après ses 21 jours", () => {
    const hurt = baseContext({ sessions: [], discomfort: { zone: "back", days: 2 } }, { discipline: "SHOW_JUMPING" });
    const p = buildProgram(hurt, { kind: "focus", focus: "obstacles", weeks: 6, availability: { weekdays: [1, 2, 3, 4, 5, 6, 7], minutes: 60, target: 3 } });
    if (p.status !== "ok") throw new Error("programme attendu");
    const types = programWeeksView(p).slice(3).flatMap((w) => w.sessions.map((s) => s.type));
    expect(types).toContain("OBSTACLE");
  });
});
