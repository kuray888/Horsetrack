import { describe, expect, it } from "vitest";
import { buildProgram } from "@/coach/program";
import { blockWeekToday, blockSessionCheck, heroShowsDoneToday, adaptBlock, autoHoldDue, blockSessionMarks, moveBlockSession, onDays, replaceBlockSession, blockWeekAt, programNow, programSessionStats, retestAsked, snapshotBlock } from "@/coach/programBlock";
import { baseContext, EVAL_NOW } from "@/coach/eval/scenarios";
import { addDays, type CoachSessionInput } from "@/coach/facts";
import { isFirstProgram, toDate } from "@/coach/programHistory";
import { exerciseById } from "@/coach/exerciseLibrary";

// EVAL_NOW : mercredi 28 octobre 2026, 10 h ; le bloc commence le lundi 26.
const ALL = { weekdays: [1, 2, 3, 4, 5, 6, 7], minutes: 60, target: 3 };
const ctx = baseContext({ sessions: [] }, { discipline: "SHOW_JUMPING" });
const program = buildProgram(ctx, { kind: "focus", focus: "flat", weeks: 6, availability: ALL });
if (program.status !== "ok") throw new Error("programme attendu");
const block = snapshotBlock(program, { horseId: "h1", kind: "focus", focus: "flat", blockIndex: 0, avoidExerciseIds: [] });
const done = (date: Date, activityType: CoachSessionInput["activityType"] = "dressage"): CoachSessionInput => ({ date, activityType, durationMinutes: 45, intensity: "medium", completed: true });
const dates = (block.sessions ?? []).map((s) => toDate(s.date));
const at = (d: Date, h = 10) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h);
const week1 = dates.filter((d) => d < new Date(2026, 10, 2));

describe("rattrapage : une séance ratée, montée plus tard dans la même semaine", () => {
  it("compte comme faite : la semaine est complète", () => {
    const sunday = new Date(2026, 10, 1);
    // Un jour libre après la 1re séance de la semaine 1 (mercredi → jeudi).
    const free = [...Array(6).keys()].map((i) => addDays(week1[0], i + 1)).find((d) => d <= sunday && !week1.some((w) => w.getTime() === d.getTime()));
    expect(free).toBeDefined();
    // La 1re séance ratée, rattrapée le jour libre ; toutes les autres faites à leur jour.
    const rides = [...week1.slice(1), free!].map((d) => done(at(d)));
    const m = blockSessionMarks(block, rides, at(sunday, 20)).filter((x) => x.week === 1);
    expect(m.every((x) => x.mark === "done")).toBe(true);
    expect(programSessionStats(block, rides, at(sunday, 20)).weekComplete).toBe(true);
  });
  it("jamais plus de faites que de séances montées", () => {
    const rides = [done(at(week1[week1.length - 1]))];
    const m = blockSessionMarks(block, rides, at(new Date(2026, 10, 1), 20)).filter((x) => x.week === 1);
    expect(m.filter((x) => x.mark === "done")).toHaveLength(1);
  });
});

describe("séances du programme : faites, à venir, passées", () => {
  it("faite le jour même ; passée sans séance = « past » (neutre)", () => {
    const now = at(addDays(week1[1], 0), 20);
    const m = blockSessionMarks(block, [done(at(week1[0]))], now);
    expect(m[0].mark).toBe("done");
    expect(m[1].mark).toBe("upcoming");
    const later = blockSessionMarks(block, [], at(addDays(week1[1], 1)));
    expect(later[0].mark).toBe("past");
  });
  it("une séance faite un autre jour de la semaine fait la suivante en avance, une seule fois", () => {
    // Un jour sans séance du programme, avant la 2e séance de la semaine 1.
    const free = [...Array(7).keys()].map((i) => addDays(new Date(2026, 9, 26), i)).find((d) => d > week1[0] && d < week1[1] && !week1.some((w) => w.getTime() === d.getTime()));
    if (!free) return; // calendrier sans trou : rien à vérifier
    const m = blockSessionMarks(block, [done(at(free))], at(free, 20));
    expect(m.filter((s) => s.mark === "done")).toHaveLength(1);
    expect(m[1].mark).toBe("done");
  });
  it("ni le pansage ni le repos ne comptent ; jamais plus de faites que de prévues", () => {
    const m = blockSessionMarks(block, [done(at(week1[0]), "pansage"), done(at(week1[0]), "repos")], at(week1[0], 20));
    expect(m[0].mark).toBe("upcoming");
    const all = dates.map((d) => done(at(d)));
    const extra = [...all, ...all.map((s) => ({ ...s, date: addDays(s.date, 1) }))];
    const n = programNow(block, { ...ctx, sessions: extra, now: addDays(EVAL_NOW, 60) }, addDays(EVAL_NOW, 60));
    expect(n.done).toBeLessThanOrEqual(n.planned);
  });
  it("commencé un dimanche pour le lundi : une séance du dimanche compte pour la semaine 1", () => {
    const sunday = new Date(2026, 9, 25);
    const b = { ...block, createdOn: "2026-10-25" };
    const m = blockSessionMarks(b, [done(at(sunday))], at(sunday, 20));
    expect(m[0].mark).toBe("done");
    // Sans date de départ notée (anciens blocs) : rien d'avant le lundi ne compte.
    expect(blockSessionMarks(block, [done(at(sunday))], at(sunday, 20))[0].mark).toBe("upcoming");
  });
  it("la semaine de l'onglet Coach suit les mêmes règles", () => {
    const w = blockWeekAt(block, new Date(2026, 9, 26), [done(at(week1[0]))], at(week1[0], 20));
    expect(w?.sessions[0].done).toBe(true);
  });
});

describe("programNow : la carte « Prochaine séance »", () => {
  it("la prochaine séance, et si c'est aujourd'hui", () => {
    const now = at(week1[0], 8);
    const n = programNow(block, { ...ctx, now }, now);
    expect(n.next?.date.getTime()).toBe(week1[0].getTime());
    expect(n.nextIsToday).toBe(true);
    expect(n).toMatchObject({ week: 1, total: 6, state: "active", startsOn: null });
    expect(n.todayCheck?.status).not.toBe("skip");
    expect(n.weekSessions.every((s) => s.week === 1)).toBe(true);
  });
  it("pas encore commencé : le premier lundi est dit", () => {
    const now = new Date(2026, 9, 25, 10);
    const n = programNow(block, { ...ctx, now }, now);
    expect(n.startsOn?.getTime()).toBe(new Date(2026, 9, 26).getTime());
    expect(n.next?.week).toBe(1);
    expect(n.nextIsToday).toBe(false);
  });
  it("une séance de la semaine suivante ne se fait pas aujourd'hui : elle ne compterait pas", () => {
    // Dimanche 1er novembre (fin de semaine 1), toutes ses séances faites : la prochaine est lundi, semaine 2.
    const sunday = new Date(2026, 10, 1, 10);
    const n = programNow(block, { ...ctx, sessions: week1.map((d) => done(at(d))), now: sunday }, sunday);
    expect(n.next?.week).toBe(2);
    expect(n.todayCheck).toBeNull();
    expect(n.todayMinutes).toBeNull();
  });
  it("commencé un dimanche (createdOn) : la séance du lundi peut se faire dès dimanche, et compte", () => {
    const sunday = new Date(2026, 9, 25, 10);
    const b = { ...block, createdOn: "2026-10-25" };
    const n = programNow(b, { ...ctx, now: sunday }, sunday);
    expect(n.todayCheck).not.toBeNull();
    expect(programNow(block, { ...ctx, now: sunday }, sunday).todayCheck).toBeNull();
    const after = programNow(b, { ...ctx, sessions: [done(at(sunday, 9))], now: at(new Date(2026, 9, 26), 8) }, at(new Date(2026, 9, 26), 8));
    expect(after.done).toBe(1);
  });
  it("déjà une séance aujourd'hui : on n'en propose pas une deuxième", () => {
    const now = at(week1[0], 18);
    const n = programNow(block, { ...ctx, sessions: [done(at(week1[0], 9))], now }, now);
    expect(n.doneToday).toBe(true);
    expect(n.todayCheck).toBeNull();
    expect(n.next?.date.getTime()).toBe(week1[1].getTime());
  });
  it("il boite aujourd'hui : pas de séance, même en avance", () => {
    const now = at(week1[0], 8);
    const n = programNow(block, { ...ctx, now, checkIn: { date: now, state: "lame" } }, now);
    expect(n.todayCheck?.status).toBe("skip");
    expect(n.todayMinutes).toBeNull();
  });
  it("blessé : en pause, aucune séance proposée", () => {
    const hurt = baseContext({ sessions: [] }, { injuries: [{ id: "i", type: "Tendinite", occurredAt: null, recoveryStatus: "IN_PROGRESS", note: "" }] });
    const n = programNow(block, { ...hurt, now: EVAL_NOW }, EVAL_NOW);
    expect(n.state).toBe("paused");
    expect(n.todayCheck).toBeNull();
  });
  it("fini ou arrêté : plus de prochaine séance", () => {
    const end = addDays(EVAL_NOW, 50);
    expect(programNow(block, { ...ctx, now: end }, end).next).toBeNull();
    expect(programNow({ ...block, status: "abandoned" }, { ...ctx, now: EVAL_NOW }, EVAL_NOW).next).toBeNull();
  });
});

describe("« Mieux / Pareil / Moins bien ? » seulement après la séance de reprise faite", () => {
  const retest = (block.sessions ?? []).find((s) => s.retest);
  it("pas faite : on ne demande pas", () => {
    if (!retest) return;
    const after = addDays(toDate(retest.date), 1);
    expect(retestAsked(block, after, [])).toBe(false);
    expect(retestAsked(block, after, [done(at(toDate(retest.date)))])).toBe(true);
  });
});

describe("analyse : une séance notée pendant un programme", () => {
  it("1re séance, jours depuis le départ, semaine complète", () => {
    const b = { ...block, createdOn: "2026-10-25" };
    const first = programSessionStats(b, [done(at(week1[0]))], at(week1[0], 20));
    expect(first).toMatchObject({ first: true, week: 1, daysSinceStart: Math.round((week1[0].getTime() - new Date(2026, 9, 25).getTime()) / 864e5), weekComplete: false });
    const all = programSessionStats(b, week1.map((d) => done(at(d))), at(week1[week1.length - 1], 20));
    expect(all.weekComplete).toBe(true);
    expect(all.first).toBe(false);
  });
});

describe("une séance notée avant de commencer le programme n'en fait pas partie", () => {
  it("le jour du départ, une séance déjà notée ne compte pas pour la semaine 1", () => {
    const sunday = new Date(2026, 9, 25, 10);
    const busy = { ...block, createdOn: "2026-10-25", createdDayBusy: true };
    expect(blockSessionMarks(busy, [done(at(sunday, 9))], at(sunday, 20)).every((m) => m.mark !== "done")).toBe(true);
    const free = { ...block, createdOn: "2026-10-25" };
    expect(blockSessionMarks(free, [done(at(sunday, 9))], at(sunday, 20))[0].mark).toBe("done");
  });
});

describe("ajustement automatique : une semaine qui n'atteindra plus la moitié", () => {
  const last = week1[week1.length - 1];
  it("dû quand même tout ce qui reste ne ferait pas la moitié", () => {
    expect(week1.length).toBeGreaterThanOrEqual(3);
    const now = at(last, 8);
    expect(autoHoldDue(block, { ...ctx, now }, now)).toMatchObject({ week: 1, done: 0, planned: week1.length });
    // Avant : il reste assez de séances pour atteindre la moitié.
    const before = at(week1[0], 8);
    expect(autoHoldDue(block, { ...ctx, now: before }, before)).toBeNull();
    // Assez de séances faites : rien à ajuster.
    expect(autoHoldDue(block, { ...ctx, sessions: week1.slice(0, 2).map((d) => done(at(d))), now }, now)).toBeNull();
  });
  it("une seule fois par semaine, et jamais pour la dernière", () => {
    const now = at(last, 8);
    expect(autoHoldDue({ ...block, heldAfterWeek: 1 }, { ...ctx, now }, now)).toBeNull();
    const end = new Date(2026, 11, 6, 8);
    expect(autoHoldDue(block, { ...ctx, now: end }, end)).toBeNull();
  });
  it("adaptBlock(held) : la semaine suivante reprend la même étape", () => {
    const now = at(last, 8);
    const r = adaptBlock(block, { ...ctx, now }, ALL, now, { held: true });
    expect(r.status).toBe("adapted");
    if (r.status === "adapted") expect(r.held).toBe(true);
  });
});

describe("ajuster une séance sans recalculer le programme", () => {
  const free = (d: Date) => ![...dates].some((x) => x.getTime() === d.getTime());
  it("déplacer : même semaine, jour libre, revérifiée", () => {
    const now = at(week1[0], 8);
    const target = [...Array(7).keys()].map((i) => addDays(new Date(2026, 9, 26), i)).find((d) => d >= week1[0] && free(d));
    if (!target) return;
    const r = moveBlockSession(block, week1[0], target, { ...ctx, now }, now);
    expect(r.status).toBe("ok");
    if (r.status === "ok") {
      expect((r.block.sessions ?? []).some((s) => toDate(s.date).getTime() === target.getTime())).toBe(true);
      expect(r.block.sessions).toHaveLength((block.sessions ?? []).length);
    }
  });
  it("déplacer : jamais dans une autre semaine, ni dans le passé, ni sur un jour pris", () => {
    const now = at(week1[0], 8);
    expect(moveBlockSession(block, week1[0], addDays(week1[0], 7), { ...ctx, now }, now).status).toBe("refused");
    expect(moveBlockSession(block, week1[0], addDays(week1[0], -1), { ...ctx, now }, now).status).toBe("refused");
    expect(moveBlockSession(block, week1[0], week1[1], { ...ctx, now }, now).status).toBe("refused");
  });
  it("déplacer : un jour où il boite est refusé", () => {
    const now = at(week1[0], 8);
    const target = [...Array(7).keys()].map((i) => addDays(new Date(2026, 9, 26), i)).find((d) => d.getTime() === week1[0].getTime());
    const lame = { ...ctx, now, checkIn: { date: now, state: "lame" as const } };
    // Le jour même (il boite aujourd'hui) : on ne peut pas y mettre une séance déplacée d'un autre jour.
    if (target) expect(moveBlockSession(block, week1[1], target, lame, now).status).toBe("refused");
  });
  it("remplacer : même type et même durée, d'autres exercices", () => {
    const r = replaceBlockSession(block, week1[0], { ...ctx, now: at(week1[0], 8) });
    expect(r.status).toBe("ok");
    if (r.status === "ok") {
      const before = (block.sessions ?? [])[0];
      const after = (r.block.sessions ?? [])[0];
      expect(after.type).toBe(before.type);
      expect(after.durationMin).toBe(before.durationMin);
      expect(after.exerciseIds.join()).not.toBe(before.exerciseIds.join());
    }
  });
});

describe("version manège", () => {
  it("une sortie en extérieur devient une séance de carrière, même durée ; une autre séance est refusée", () => {
    const outing = (block.sessions ?? []).find((s) => s.type === "SORTIE_EXTERIEURE");
    const withOuting = outing ? block : { ...block, sessions: (block.sessions ?? []).map((s, i) => (i === 0 ? { ...s, type: "SORTIE_EXTERIEURE" as const } : s)) };
    const target = (withOuting.sessions ?? []).find((s) => s.type === "SORTIE_EXTERIEURE")!;
    const day = toDate(target.date);
    const r = replaceBlockSession(withOuting, day, { ...ctx, now: at(day, 8) }, { indoor: true });
    expect(r.status).toBe("ok");
    if (r.status === "ok") {
      const after = (r.block.sessions ?? []).find((s) => s.date === target.date)!;
      expect(after.type).not.toBe("SORTIE_EXTERIEURE");
      expect(after.durationMin).toBe(target.durationMin);
    }
    const other = (withOuting.sessions ?? []).find((s) => s.type !== "SORTIE_EXTERIEURE")!;
    expect(replaceBlockSession(withOuting, toDate(other.date), { ...ctx, now: at(toDate(other.date), 8) }, { indoor: true }).status).toBe("refused");
  });
});

describe("semaine 1 offerte : le tout premier programme seulement", () => {
  it("arrêter puis recommencer ne redonne pas une semaine offerte", () => {
    const first = { ...block, id: "a", createdOn: "2026-10-25" };
    const stopped = { ...first, status: "abandoned" as const };
    const again = { ...block, id: "b", createdOn: "2026-10-27" };
    expect(isFirstProgram([first], "a")).toBe(true);
    expect(isFirstProgram([stopped, again], "b")).toBe(false);
    expect(isFirstProgram([], null)).toBe(true);
    expect(isFirstProgram([stopped], null)).toBe(false);
  });
});

describe("ajuster ne touche au planning que les jours concernés", () => {
  it("onDays garde seulement les jours donnés", () => {
    const list = dates.map((d) => ({ date: d, id: d.toISOString() }));
    expect(onDays(list, [dates[0], dates[2]])).toHaveLength(2);
    expect(onDays(list)).toHaveLength(list.length);
  });
});

describe("plafond de +10 % aussi quand la suite est refaite", () => {
  it("la 1re semaine refaite ne dépasse pas la dernière semaine gardée + 10 %", () => {
    const later = new Date(2026, 10, 4, 10); // mercredi de la semaine 2
    for (const held of [false, true]) {
      const r = adaptBlock(block, { ...ctx, now: later }, ALL, later, { held });
      if (r.status !== "adapted") continue;
      const sum = (from: Date) => (r.block.sessions ?? []).filter((s) => toDate(s.date) >= from && toDate(s.date) < addDays(from, 7)).reduce((n, s) => n + s.durationMin, 0);
      const kept = sum(new Date(2026, 10, 2));
      const first = sum(new Date(2026, 10, 9));
      if (kept > 0) expect(first).toBeLessThanOrEqual(Math.floor(kept * 1.1) || first);
    }
  });
});

describe("ajustement automatique : une semaine jugée « Dur »", () => {
  const last = week1[week1.length - 1];
  const allDone = week1.map((d) => done(at(d)));
  const now = at(last, 20);
  it("finie et jugée dure au moins une fois sur deux : la suivante reprend la même étape", () => {
    const feels = week1.slice(0, Math.ceil(week1.length / 2)).map((d) => ({ date: d, feel: "hard" as const }));
    expect(autoHoldDue(block, { ...ctx, sessions: allDone, feels, now }, now)).toMatchObject({ week: 1, reason: "hard" });
  });
  it("une seule séance dure sur trois, ou une semaine pas finie : rien", () => {
    const one = [{ date: week1[0], feel: "hard" as const }];
    if (week1.length >= 3) expect(autoHoldDue(block, { ...ctx, sessions: allDone, feels: one, now }, now)).toBeNull();
    const early = at(week1[1], 20);
    const feels = week1.map((d) => ({ date: d, feel: "hard" as const }));
    expect(autoHoldDue(block, { ...ctx, sessions: week1.slice(0, 2).map((d) => done(at(d))), feels, now: early }, early)).toBeNull();
  });
});

describe("carte « Ton programme » : « Séance du jour faite »", () => {
  it("pas avant le premier lundi du programme (vu le 13/12 : commencé un dimanche après une séance)", () => {
    expect(heroShowsDoneToday({ doneToday: true, startsOn: new Date(2026, 11, 21) })).toBe(false);
    expect(heroShowsDoneToday({ doneToday: true, startsOn: null })).toBe(true);
    expect(heroShowsDoneToday({ doneToday: false, startsOn: null })).toBe(false);
  });
});

describe("chaque séance du programme suit son cheval, sa forme du jour et ses concours", () => {
  const s = (block.sessions ?? []).map((x) => ({ ...x, date: toDate(x.date) })).find((x) => x.durationMin > 40 || x.intensity !== "LOW")!;
  const day = s.date;
  const at9 = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 9);
  const comp = (d: Date) => ({ type: "concours" as const, date: d, endDate: null, nextDueDate: null });
  it("raide ou fatigué ce jour-là : la séance se fait plus légère", () => {
    const r = blockSessionCheck(s, { ...ctx, now: at9, checkIn: { date: at9, state: "tired" } });
    expect(r.status).toBe("lighter");
  });
  it("il boite ce jour-là : pas cette séance", () => {
    expect(blockSessionCheck(s, { ...ctx, now: at9, checkIn: { date: at9, state: "lame" } }).status).toBe("skip");
  });
  it("jour de concours : pas de séance de travail en plus", () => {
    expect(blockSessionCheck(s, { ...ctx, appointments: [comp(day)] }).status).toBe("skip");
  });
  it("veille de concours : 40 min au plus", () => {
    const r = blockSessionCheck({ ...s, durationMin: 60 }, { ...ctx, appointments: [comp(addDays(day, 1))] });
    expect(r.status).not.toBe("ok");
    if (r.status === "lighter") expect(r.maxDurationMin).toBeLessThanOrEqual(40);
  });
  it("plus de cavalettis depuis le départ : une séance qui en demande ne se fait pas", () => {
    const withCav = { ...s, type: "BARRES_AU_SOL" as const, exerciseIds: ["BARRES_AU_SOL.0.0"] };
    const cavId = ["BARRES_AU_SOL", "OBSTACLE"].flatMap((ty) => [0, 1, 2, 3, 4].flatMap((v) => [0, 1, 2, 3].map((j) => `${ty}.${v}.${j}`))).find((id) => exerciseById(id)?.needsCavaletti)!;
    const r = blockSessionCheck({ ...withCav, type: exerciseById(cavId)!.type, exerciseIds: [cavId] }, { ...ctx, grounds: { poles: true, jumps: true, trails: true, cavaletti: false } });
    expect(r.status).toBe("skip");
  });
});

describe("départ reculé de plus d'une semaine : la semaine d'attente ne compte pas", () => {
  // Commencé le dimanche 1er novembre, semaine du 2 déjà remplie par son planning :
  // le programme commence le lundi 9 (program.ts). Les séances du 2 au 6 sont les siennes.
  const planned = [0, 1, 2, 3, 4].map((i) => ({ date: new Date(2026, 10, 2 + i, 18), activityType: "dressage" as const, durationMinutes: 45, intensity: "medium" as const, completed: false }));
  const now0 = new Date(2026, 10, 1, 22);
  const c0 = { ...baseContext({ sessions: planned }, { discipline: "DRESSAGE" }), now: now0 };
  const p = buildProgram(c0, { kind: "focus", focus: "flat", weeks: 6, availability: { weekdays: [1, 2, 3, 4, 5], minutes: 45, target: 3 } });
  if (p.status !== "ok") throw new Error("programme attendu");
  const b = snapshotBlock(p, { horseId: "h1", kind: "focus", focus: "flat", blockIndex: 0, avoidExerciseIds: [], createdOn: now0 });
  const rode = planned.slice(0, 3).map((s) => ({ ...s, completed: true }));
  it("ses séances de la semaine d'attente ne font aucune séance du programme", () => {
    expect(toDate(b.startedAt).getDate()).toBe(9);
    const m = blockSessionMarks(b, rode, new Date(2026, 10, 8, 20));
    expect(m.filter((x) => x.mark === "done")).toHaveLength(0);
    expect(programSessionStats(b, rode, new Date(2026, 10, 6, 20)).weekComplete).toBe(false);
    expect(blockWeekToday(b, new Date(2026, 10, 3, 10))).toBe(0);
  });
});
