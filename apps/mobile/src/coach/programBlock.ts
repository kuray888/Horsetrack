import { t } from "@/i18n";
import type { Skill } from "@/coach/exerciseSkills";
import { addDays, buildCoachFacts, dayDiff, isoDate, isWork as factsIsWork, startOfDay, type CoachContext, type CoachSessionInput } from "@/coach/facts";
import { buildConstraints, missingKit } from "@/coach/constraints";
import { DISCOMFORT_MAX_DAYS } from "@/today/discomfort";
import { retestWeek, goalPhases, planWeeks, type Program, type ProgramFocus, type ProgramPhase } from "@/coach/program";
import { toDate, type BlockSession, type ProgramBlock, type BlockOutcome } from "@/coach/programHistory";
import type { WeekAvailability } from "@/coach/weekPlan";
import { exerciseById, INTENSITY_ORDER, riderLevelAtLeast, SESSION_TYPE_INFO } from "@/coach/exerciseLibrary";
import { SESSION_META, type SessionIntensity, type SessionType } from "@/lib/sessionContent";
import { bodyKey, composeExercises } from "@/coach/suggestion";

/**
 * Un bloc de programme commencé (« Commencer ce programme ») : sa photo, ce
 * qu'on en voit, où on en est, la suite refaite selon ce qui a été fait
 * (Premium) et son bilan. Sur l'appareil, sans IA. Pur, testé.
 */

export type SessionView = { date: Date; type: SessionType; durationMin: number; intensity: SessionIntensity; exerciseIds: string[]; retest?: boolean };
export type WeekView = { weekStart: Date; phase: ProgramPhase; sessions: SessionView[]; competitionDays: Date[]; alreadyPlanned: number };

const WEEK = 7;

/** Ce qu'un programme calculé montre, semaine par semaine. */
export function programWeeksView(program: Extract<Program, { status: "ok" }>): WeekView[] {
  return program.weeks.map((w) => ({
    weekStart: w.weekStart,
    phase: w.phase,
    sessions: w.days.flatMap((d) =>
      d.kind === "session" && d.suggestion.sessionType
        ? [
            {
              date: d.date,
              type: d.suggestion.sessionType as SessionType,
              durationMin: d.suggestion.durationMin,
              intensity: d.suggestion.intensity,
              exerciseIds: d.suggestion.exerciseIds,
              ...(d.suggestion.retest ? { retest: true } : {}),
            },
          ]
        : []
    ),
    competitionDays: w.days.filter((d) => d.kind === "competition").map((d) => d.date),
    alreadyPlanned: w.days.filter((d) => d.kind === "planned").length,
  }));
}

/** La photo d'un programme qui commence. */
export function snapshotBlock(
  program: Extract<Program, { status: "ok" }>,
  meta: { horseId: string; kind: "fitness" | "focus"; focus?: ProgramFocus; blockIndex: number; avoidExerciseIds: readonly string[]; levelShift?: number; skill?: Skill; createdOn?: Date; createdDayBusy?: boolean }
): ProgramBlock {
  const startedAt = isoDate(program.weeks[0].weekStart);
  const sessions: BlockSession[] = programWeeksView(program).flatMap((w) =>
    w.sessions.map((s) => ({ date: isoDate(s.date), type: s.type, durationMin: s.durationMin, intensity: s.intensity, exerciseIds: s.exerciseIds, ...(s.retest ? { retest: true } : {}) }))
  );
  return {
    id: `${meta.horseId}:${meta.kind}:${meta.kind === "focus" ? meta.focus : "all"}:${startedAt}`,
    horseId: meta.horseId,
    kind: meta.kind,
    ...(meta.kind === "focus" ? { focus: meta.focus } : {}),
    startedAt,
    ...(meta.createdOn ? { createdOn: isoDate(meta.createdOn) } : {}),
    ...(meta.createdDayBusy ? { createdDayBusy: true } : {}),
    weeks: program.weeks.length,
    exerciseIds: sessions.flatMap((s) => s.exerciseIds),
    sessions,
    blockIndex: meta.blockIndex,
    avoidExerciseIds: [...meta.avoidExerciseIds],
    ...(meta.levelShift ? { levelShift: meta.levelShift } : {}),
    ...(meta.skill ? { skill: meta.skill } : {}),
    status: "active",
  };
}

const goalKind = (b: ProgramBlock) => (b.kind === "fitness" ? "fitness" : "focus");
const weekStartOf = (b: ProgramBlock, i: number) => addDays(toDate(b.startedAt), i * WEEK);
export const blockEnd = (b: ProgramBlock) => weekStartOf(b, b.weeks);

/** Le bloc tel qu'il a été commencé : jamais recalculé à l'ouverture. */
export function blockWeeksView(b: ProgramBlock): WeekView[] {
  const phases = goalPhases(goalKind(b), b.focus, b.weeks, b.levelShift ?? 0);
  return phases.map((phase, i) => {
    const start = weekStartOf(b, i);
    const end = addDays(start, WEEK);
    return {
      weekStart: start,
      phase,
      sessions: (b.sessions ?? [])
        .map((s) => ({ ...s, date: toDate(s.date) }))
        .filter((s) => s.date >= start && s.date < end)
        .sort((x, y) => x.date.getTime() - y.date.getTime()),
      competitionDays: [],
      alreadyPlanned: 0,
    };
  });
}

// Comme la semaine du coach : ni repos ni pansage ne comptent comme une séance faite.
const isWork = (s: CoachSessionInput) => s.completed && factsIsWork(s);

export type BlockProgress = {
  /** Semaine en cours, de 1 au nombre de semaines. */
  week: number;
  totalWeeks: number;
  done: number;
  planned: number;
  ended: boolean;
  /** Séances faites / prévues la dernière semaine terminée ; null s'il n'y en a pas. */
  lastWeekRatio: number | null;
};

/** Où en est le bloc : `sessions` = séances de CE cheval. */
export function blockProgress(b: ProgramBlock, sessions: readonly CoachSessionInput[], now: Date): BlockProgress {
  const start = toDate(b.startedAt);
  const end = blockEnd(b);
  const today = startOfDay(now);
  const week = Math.min(b.weeks, Math.max(1, Math.floor(dayDiff(start, today) / WEEK) + 1));
  const doneIn = (from: Date, to: Date) => sessions.filter((s) => isWork(s) && s.date >= from && s.date < to && s.date <= now).length;
  const plannedIn = (from: Date, to: Date) => (b.sessions ?? []).filter((s) => toDate(s.date) >= from && toDate(s.date) < to).length;
  const lastIndex = Math.floor(dayDiff(start, today) / WEEK) - 1;
  let lastWeekRatio: number | null = null;
  if (lastIndex >= 0 && lastIndex < b.weeks) {
    const from = weekStartOf(b, lastIndex);
    const to = addDays(from, WEEK);
    const p = plannedIn(from, to);
    if (p > 0) lastWeekRatio = Math.min(1, doneIn(from, to) / p);
  }
  // Séances du programme faites (le jour même ou en avance) : jamais plus que prévu,
  // le même compte partout (Accueil, onglet Coach, récompense, widget).
  const done = blockSessionMarks(b, sessions, now).filter((m) => m.mark === "done").length;
  return { week, totalWeeks: b.weeks, done, planned: (b.sessions ?? []).length, ended: today >= end, lastWeekRatio };
}

/** État du bloc aujourd'hui. Cheval blessé ou en soins : en pause, c'est le vétérinaire qui décide. */
export function blockState(b: ProgramBlock, ctx: Pick<CoachContext, "horse">, now: Date): "active" | "finished" | "paused" | "abandoned" {
  if (b.status === "abandoned") return "abandoned";
  if (startOfDay(now) >= blockEnd(b)) return "finished";
  if (ctx.horse.injuries.some((i) => i.recoveryStatus === "IN_PROGRESS") || ctx.horse.fitnessLevel === "RESTING") return "paused";
  return "active";
}

/** Les séances que le bloc a mises au planning pour ses semaines à partir de
 * `cut`, pas encore faites : même jour et même activité qu'une séance de sa
 * photo. Ce sont les seules que « Adapter la suite » peut remplacer : jamais
 * une séance créée ou faite par le cavalier. */
export function blockPlannedFuture<T extends { date: Date; activityType: string; completed: boolean }>(b: ProgramBlock, sessions: readonly T[], cut: Date): T[] {
  const keys = new Set(
    (b.sessions ?? []).filter((s) => toDate(s.date) >= cut).map((s) => `${toDate(s.date).toDateString()}|${SESSION_TYPE_INFO[s.type].activity}`)
  );
  // Les séances « Tout ajouter au planning » portent la liste de leurs exercices
  // (lignes « • … ») : une séance du cavalier, même jour et même activité mais
  // sans cette liste, n'est jamais remplacée.
  const fromBlock = (s: T) => !("notes" in s) || typeof (s as { notes?: unknown }).notes !== "string" || (s as unknown as { notes: string }).notes.includes("•");
  return sessions.filter((s) => !s.completed && s.date >= cut && fromBlock(s) && keys.has(`${startOfDay(s.date).toDateString()}|${s.activityType}`));
}

export type Adaptation = { status: "adapted"; block: ProgramBlock; held: boolean; cut: Date } | { status: "unchanged" } | { status: "paused"; reason: string };

/**
 * La suite du bloc refaite d'après ce qui a été fait (Premium). Seules les
 * semaines pas encore commencées changent : ce qui est passé ou en cours
 * reste tel quel. Au planning, seules les séances que le bloc y avait mises
 * pour la suite, pas encore faites, sont remplacées (blockPlannedFuture) ;
 * jamais une séance du cavalier. Une semaine terminée à
 * moins de la moitié des séances prévues : la suivante reprend la même phase,
 * jamais plus soutenue. La semaine de souffle reste la dernière.
 */
export function adaptBlock(b: ProgramBlock, ctx: CoachContext, availability: WeekAvailability, now: Date, opts: { held?: boolean } = {}): Adaptation {
  const today = startOfDay(now);
  const first = Array.from({ length: b.weeks }, (_, i) => i).find((i) => weekStartOf(b, i) > today);
  if (first === undefined) return { status: "unchanged" };
  const progress = blockProgress(b, ctx.sessions, now);
  const held = opts.held ?? (progress.lastWeekRatio !== null && progress.lastWeekRatio < 0.5);
  const phases = goalPhases(goalKind(b), b.focus, b.weeks, b.levelShift ?? 0);
  const future = phases.slice(first).map((phase, k) => {
    if (!held || k !== 0 || first === b.weeks - 1) return phase;
    // On reprend la phase d'avant, plafonnée : jamais plus dur après une semaine manquée.
    const previous = phases[Math.max(0, first - 1)];
    return { ...previous, limits: { ...previous.limits, maxIntensity: "MEDIUM" as const } };
  });
  const starts = future.map((_, k) => weekStartOf(b, first + k));
  const cut = weekStartOf(b, first);
  // Les séances que le bloc avait mises au planning pour la suite vont être
  // remplacées : elles ne doivent ni occuper les jours ni compter dans l'objectif.
  const owned = new Set(blockPlannedFuture(b, ctx.sessions, cut));
  const plan = planWeeks({ ...ctx, sessions: ctx.sessions.filter((s) => !owned.has(s)) }, starts, future, availability, {
    blockIndex: b.blockIndex,
    // Ni les corps de séance du bloc d'avant, ni ceux déjà passés de celui-ci.
    avoidExerciseIds: [...(b.avoidExerciseIds ?? []), ...(b.sessions ?? []).filter((s) => toDate(s.date) < cut).flatMap((s) => s.exerciseIds)],
    ...(b.skill ? { skill: b.skill } : {}),
    // Plafond de +10 % aussi entre la dernière semaine gardée et la 1re refaite.
    prevWeekMinutes: (b.sessions ?? []).filter((s) => toDate(s.date) < cut && toDate(s.date) >= addDays(cut, -WEEK)).reduce((n, s) => n + s.durationMin, 0),
  });
  if (plan.status !== "ok") return { status: "paused", reason: plan.reason };
  const kept = (b.sessions ?? []).filter((s) => toDate(s.date) < cut);
  // La reprise de la semaine 1 (« pour voir le progrès ») survit à l'adaptation.
  const firstWeek = new Map<string, string[]>();
  for (const s of b.sessions ?? []) {
    if (toDate(s.date) < weekStartOf(b, 1) && !firstWeek.has(s.type)) firstWeek.set(s.type, s.exerciseIds);
  }
  const weeks = b.weeks >= 4 ? retestWeek(plan.weeks, b.weeks - 2 - first, firstWeek) : plan.weeks;
  const fresh: BlockSession[] = programWeeksView({ status: "ok", weeks, checklist: [] }).flatMap((w) =>
    w.sessions.map((s) => ({ date: isoDate(s.date), type: s.type, durationMin: s.durationMin, intensity: s.intensity, exerciseIds: s.exerciseIds, ...(s.retest ? { retest: true } : {}) }))
  );
  const sessions = [...kept, ...fresh];
  return {
    status: "adapted",
    held,
    cut,
    block: { ...b, sessions, exerciseIds: sessions.flatMap((s) => s.exerciseIds), adaptedAt: isoDate(today) },
  };
}

export type BlockSummary = { done: number; planned: number; minutes: number; activeWeeks: number; totalWeeks: number };

/** Le bilan d'un bloc, d'après les séances faites pendant ses semaines. */
export function blockSummary(b: ProgramBlock, sessions: readonly CoachSessionInput[]): BlockSummary {
  const start = toDate(b.startedAt);
  const end = blockEnd(b);
  const inBlock = sessions.filter((s) => isWork(s) && s.date >= start && s.date < end);
  const weeks = new Set(inBlock.map((s) => Math.floor(dayDiff(start, startOfDay(s.date)) / WEEK)));
  return {
    done: inBlock.length,
    planned: (b.sessions ?? []).length,
    minutes: inBlock.reduce((sum, s) => sum + (s.durationMinutes ?? 0), 0),
    activeWeeks: weeks.size,
    totalWeeks: b.weeks,
  };
}

export type SessionCheck =
  | { status: "ok" }
  /** Les règles du jour interdisent cette séance : on ne la fait pas. */
  | { status: "skip"; reason: string }
  /** Permise, mais plus légère ou plus courte que prévu. */
  | { status: "lighter"; reason: string; maxIntensity: SessionIntensity; maxDurationMin: number };

/** Règles qui tiennent au cheval ou au cavalier en général, pas au jour. */
const GENERAL_RULES = new Set(["rider_beginner", "grounds", "pony"]);

/**
 * Une séance du bloc revérifiée avec les règles de SON jour (« il boite »,
 * gêne, vaccin, concours, charge, météo, blessure notée depuis) : le bloc est
 * une photo prise au départ, mais il ne doit jamais faire faire une séance que
 * le moteur de la semaine refuserait aujourd'hui. Ne fait que resserrer.
 */
export function blockSessionCheck(s: Pick<SessionView, "date" | "type" | "intensity" | "durationMin"> & { exerciseIds?: string[] }, ctx: CoachContext): SessionCheck {
  const day = startOfDay(s.date);
  // Une gêne vaut jusqu'à 21 jours après son début, pas pour toute la suite du bloc.
  const ahead = dayDiff(startOfDay(ctx.now), day);
  const discomfort = ctx.discomfort && ctx.discomfort.days + ahead <= DISCOMFORT_MAX_DAYS ? ctx.discomfort : null;
  const dayCtx: CoachContext = { ...ctx, discomfort, now: new Date(day.getFullYear(), day.getMonth(), day.getDate(), 9) };
  const c = buildConstraints(buildCoachFacts(dayCtx, day));
  const specific = c.rules.filter((r) => !GENERAL_RULES.has(r.code));
  const reason = (specific[specific.length - 1] ?? c.rules[c.rules.length - 1])?.text ?? "";
  if (c.restRequired || !c.allowedTypes.includes(s.type)) return { status: "skip", reason };
  // La photo du bloc date du départ : un exercice qui demande des barres (terrain
  // modifié depuis) ou un Galop que le cavalier n'a pas ne se fait pas non plus.
  const unfit = (s.exerciseIds ?? []).some((id) => {
    const e = exerciseById(id);
    return !!e && ((c.noPoles && e.needsPoles) || ((c.noPoles || c.noCavaletti) && e.needsCavaletti) || !riderLevelAtLeast(c.riderLevel ?? null, e.minRiderLevel));
  });
  if (unfit) return { status: "skip", reason: reason || t("Cette séance demande du matériel ou un niveau que tu n'as pas indiqués.") };
  const tooHard = INTENSITY_ORDER.indexOf(s.intensity) > INTENSITY_ORDER.indexOf(c.maxIntensity);
  if (tooHard || s.durationMin > c.maxDurationMin) return { status: "lighter", reason, maxIntensity: c.maxIntensity, maxDurationMin: c.maxDurationMin };
  return { status: "ok" };
}

/** Une case par semaine du bloc, pour la frise de l'écran du bloc : active
 * (au moins une séance faite), en cours, passée sans séance (neutre, jamais
 * un reproche) ou à venir. */
export type WeekCell = "active" | "current" | "quiet" | "upcoming";

export function blockWeekStrip(b: ProgramBlock, sessions: readonly CoachSessionInput[], now: Date): WeekCell[] {
  const today = startOfDay(now);
  return Array.from({ length: b.weeks }, (_, i) => {
    const from = weekStartOf(b, i);
    const to = addDays(from, WEEK);
    const active = sessions.some((s) => isWork(s) && s.date >= from && s.date < to && s.date <= now);
    if (active) return "active";
    if (today >= from && today < to) return "current";
    return today >= to ? "quiet" : "upcoming";
  });
}

/** La séance de reprise (« les exercices de la semaine 1 ») est passée ou
 * c'est aujourd'hui : on peut demander « Par rapport à la semaine 1 ? ».
 * Jamais pour un bloc arrêté. Pur, testé. */
export function retestAsked(b: ProgramBlock, now: Date, sessions?: readonly CoachSessionInput[]): boolean {
  if (b.status === "abandoned") return false;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  // Avec les séances : seulement si la séance de reprise a été faite (jamais
  // « Mieux ou moins bien ? » sur une séance qu'on n'a pas montée).
  if (sessions) return blockSessionMarks(b, sessions, now).some((s) => s.retest && s.mark === "done");
  return (b.sessions ?? []).some((s) => s.retest && toDate(s.date) <= today);
}

export type BlockWeekNow = {
  /** Semaine du bloc, de 1 au nombre de semaines. */
  index: number;
  total: number;
  phase: ProgramPhase;
  sessions: (SessionView & { done: boolean })[];
  /** La prochaine séance à faire (aujourd'hui ou après, pas encore faite). */
  next: SessionView | null;
};

/**
 * La semaine `weekStart` d'un bloc en cours, pour « Sa semaine » de l'onglet
 * Coach : quand un bloc tourne, c'est SA semaine qui s'affiche, jamais un
 * autre plan calculé à côté (deux propositions contradictoires). Une séance
 * est faite si une séance de travail est notée ce jour-là. Null hors du bloc.
 */
export function blockWeekAt(b: ProgramBlock, weekStart: Date, sessions: readonly CoachSessionInput[], now: Date): BlockWeekNow | null {
  const weeks = blockWeeksView(b);
  const index = weeks.findIndex((w) => dayDiff(w.weekStart, startOfDay(weekStart)) === 0);
  if (index < 0) return null;
  const today = startOfDay(now);
  const marks = blockSessionMarks(b, sessions, now);
  const list = weeks[index].sessions.map((s) => ({
    ...s,
    done: marks.some((m) => m.mark === "done" && m.date.getTime() === s.date.getTime()),
  }));
  const next = list.find((s) => !s.done && s.date >= today) ?? null;
  return { index: index + 1, total: b.weeks, phase: weeks[index].phase, sessions: list, next };
}

/** Une séance du bloc et son état : faite, à venir, ou passée sans être
 * faite (montrée neutre, jamais un reproche). */
export type SessionMark = "done" | "upcoming" | "past";
export type MarkedSession = SessionView & { /** Semaine du bloc, de 1 au nombre de semaines. */ week: number; mark: SessionMark };

/**
 * Chaque séance du bloc avec son état. Faite = une séance de travail notée
 * ce jour-là ; sinon, une séance notée un autre jour de la MÊME semaine du
 * bloc (sans séance du programme ce jour-là) fait la prochaine séance de
 * cette semaine « en avance » : faire mardi la séance de jeudi ne la laisse
 * pas à faire jeudi ; à défaut, elle rattrape une séance ratée plus tôt dans
 * la même semaine. Une séance notée entre le jour où le programme a été
 * commencé et son premier lundi compte pour la semaine 1. Une séance notée
 * ne compte qu'une fois. Pur, testé.
 */
export function blockSessionMarks(b: ProgramBlock, sessions: readonly CoachSessionInput[], now: Date): MarkedSession[] {
  const start = toDate(b.startedAt);
  const end = blockEnd(b);
  const grace = graceFrom(b);
  const from = grace ?? start;
  const today = startOfDay(now);
  const key = (d: Date) => isoDate(startOfDay(d));
  const weekOf = (d: Date) => Math.max(0, Math.floor(dayDiff(start, startOfDay(d)) / WEEK));
  const list = (b.sessions ?? []).map((s) => ({ ...s, date: toDate(s.date) })).sort((x, y) => x.date.getTime() - y.date.getTime());
  const skipDay = b.createdDayBusy && b.createdOn ? b.createdOn : null;
  const workDays = [
    ...new Set(sessions.filter((s) => isWork(s) && s.date <= now && startOfDay(s.date) >= from && startOfDay(s.date) < end).map((s) => key(s.date))),
  ]
    .filter((k) => k !== skipDay)
    .sort()
    .map(toDate);
  const done = new Set<number>();
  const used = new Set<string>();
  list.forEach((s, i) => {
    const k = key(s.date);
    if (workDays.some((d) => key(d) === k)) {
      done.add(i);
      used.add(k);
    }
  });
  for (const d of workDays) {
    if (used.has(key(d))) continue;
    const free = (s: (typeof list)[number], j: number) => !done.has(j) && weekOf(s.date) === weekOf(d);
    // D'abord la prochaine séance de la semaine (faite en avance), sinon une
    // séance ratée plus tôt dans la même semaine (rattrapée) : monter mardi la
    // séance ratée lundi la compte, sans jamais en compter plus que de séances montées.
    let i = list.findIndex((s, j) => free(s, j) && startOfDay(s.date) > d);
    if (i < 0) i = list.findIndex((s, j) => free(s, j) && startOfDay(s.date) < d);
    if (i >= 0) {
      done.add(i);
      used.add(key(d));
    }
  }
  return list.map((s, i) => ({ ...s, week: weekOf(s.date) + 1, mark: done.has(i) ? "done" : s.date < today ? "past" : "upcoming" }));
}

/** Où en est un programme aujourd'hui, pour la carte « Prochaine séance ». */
export type ProgramNow = {
  state: ReturnType<typeof blockState>;
  /** Semaine en cours, de 1 au nombre de semaines (1 avant le premier lundi). */
  week: number;
  total: number;
  /** Premier lundi du programme, s'il n'a pas encore commencé. */
  startsOn: Date | null;
  /** Séances faites / prévues (jamais plus que prévu). */
  done: number;
  planned: number;
  /** La prochaine séance pas encore faite (aujourd'hui ou après). */
  next: MarkedSession | null;
  nextIsToday: boolean;
  /** Une séance de travail est déjà notée aujourd'hui : pas une deuxième. */
  doneToday: boolean;
  /** La prochaine séance faite AUJOURD'HUI, revérifiée avec les règles
   * d'aujourd'hui (il boite, gêne, gel…) ; null si on ne la propose pas. */
  todayCheck: SessionCheck | null;
  /** Durée à proposer aujourd'hui (raccourcie si les règles l'exigent). */
  todayMinutes: number | null;
  /** Les séances de la semaine en cours (la 1re avant le premier lundi). */
  weekSessions: MarkedSession[];
  /** Lundi de cette semaine-là. */
  weekStart: Date;
};

export function programNow(b: ProgramBlock, ctx: CoachContext, now: Date): ProgramNow {
  const today = startOfDay(now);
  const state = blockState(b, ctx, now);
  const marks = blockSessionMarks(b, ctx.sessions, now);
  const start = toDate(b.startedAt);
  const progress = blockProgress(b, ctx.sessions, now);
  const next = state === "active" || state === "paused" ? (marks.find((s) => s.mark === "upcoming") ?? null) : null;
  const doneToday = ctx.sessions.some((s) => isWork(s) && dayDiff(startOfDay(s.date), today) === 0 && s.date <= now);
  // Faite aujourd'hui, elle doit pouvoir compter : seulement une séance de
  // la semaine en cours du programme (ou de la 1re, entre le jour où on l'a
  // commencé et son premier lundi). Sinon « Prévue lundi », sans bouton.
  const doableToday = !!next && next.week === blockWeekToday(b, now);
  const todayCheck = state === "active" && next && doableToday && !doneToday ? blockSessionCheck({ ...next, date: today }, ctx) : null;
  const todayMinutes = next && todayCheck && todayCheck.status !== "skip" ? (todayCheck.status === "lighter" ? Math.min(next.durationMin, todayCheck.maxDurationMin) : next.durationMin) : null;
  // La semaine en cours (la 1re avant le premier lundi) : celle que dit l'en-tête.
  const shownWeek = progress.week;
  return {
    state,
    week: progress.week,
    total: b.weeks,
    startsOn: start > today ? start : null,
    done: marks.filter((s) => s.mark === "done").length,
    planned: marks.length,
    next,
    nextIsToday: !!next && dayDiff(startOfDay(next.date), today) === 0,
    doneToday,
    todayCheck,
    todayMinutes,
    weekSessions: marks.filter((s) => s.week === shownWeek),
    weekStart: addDays(start, (shownWeek - 1) * WEEK),
  };
}

/**
 * La semaine du programme où compte une séance faite aujourd'hui : 1 à N ;
 * 1 aussi entre le jour où on l'a commencé (createdOn) et son premier lundi ;
 * 0 avant. Seules ses séances se font aujourd'hui (« La faire aujourd'hui »,
 * « Suivre pas à pas ») : une autre ne compterait pas pour son jour.
 */
export function blockWeekToday(b: ProgramBlock, now: Date): number {
  const today = startOfDay(now);
  const start = toDate(b.startedAt);
  const grace = graceFrom(b);
  if (today < start) return grace && today >= grace ? 1 : 0;
  return Math.floor(dayDiff(start, today) / WEEK) + 1;
}

/**
 * Début de la période où une séance compte déjà pour la semaine 1 : le jour où
 * on a commencé (createdOn), seulement si le programme démarre le lundi
 * suivant. Quand le départ a été reculé d'une semaine de plus (semaine déjà
 * remplie par son planning, cf. buildProgram), ces séances sont les siennes,
 * pas celles du programme : aucune période de grâce. Null sinon. Pur, testé.
 */
function graceFrom(b: ProgramBlock): Date | null {
  if (!b.createdOn) return null;
  const created = startOfDay(toDate(b.createdOn));
  const start = toDate(b.startedAt);
  if (created >= start) return null;
  const nextMonday = addDays(created, 7 - ((created.getDay() + 6) % 7));
  return start.getTime() <= nextMonday.getTime() ? created : null;
}

/**
 * Ce que l'analyse retient d'une séance notée pendant un programme
 * (`program_session_done`) : la 1re séance et en combien de jours après le
 * départ, et si la semaine du programme vient d'être complète. Pur, testé.
 */
export function programSessionStats(b: ProgramBlock, sessions: readonly CoachSessionInput[], now: Date) {
  const marks = blockSessionMarks(b, sessions, now);
  const done = marks.filter((m) => m.mark === "done").length;
  const week = Math.max(1, blockWeekToday(b, now));
  const inWeek = marks.filter((m) => m.week === week);
  const weekDone = inWeek.filter((m) => m.mark === "done").length;
  const created = b.createdOn ? toDate(b.createdOn) : null;
  return {
    week,
    done,
    planned: marks.length,
    first: done === 1,
    daysSinceStart: created ? Math.max(0, dayDiff(created, startOfDay(now))) : null,
    weekComplete: inWeek.length > 0 && weekDone === inWeek.length,
  };
}

/**
 * L'ajustement automatique (Premium, audit du 2026-12-13) : même en faisant
 * tout ce qui reste, la semaine en cours n'atteindra plus la moitié de ses
 * séances (« missed »), ou elle est finie et a été jugée « Dur » au moins
 * une fois sur deux (« hard ») → la semaine suivante
 * reprend la même étape, jamais plus soutenue (adaptBlock, `held`). Une fois
 * par semaine ; jamais la dernière semaine. Renvoie le rang de la semaine
 * concernée et ses chiffres, sinon null. Pur, testé.
 */
export function autoHoldDue(b: ProgramBlock, ctx: CoachContext, now: Date): { week: number; done: number; planned: number; reason: HeldReason } | null {
  if (blockState(b, ctx, now) !== "active") return null;
  const week = blockWeekToday(b, now);
  if (week < 1 || week >= b.weeks || b.heldAfterWeek === week) return null;
  const inWeek = blockSessionMarks(b, ctx.sessions, now).filter((m) => m.week === week);
  if (inWeek.length === 0) return null;
  const done = inWeek.filter((m) => m.mark === "done").length;
  const left = inWeek.filter((m) => m.mark === "upcoming").length;
  // Même en faisant tout ce qui reste, la semaine n'atteindra plus la moitié.
  if ((done + left) / inWeek.length < 0.5) return { week, done, planned: inWeek.length, reason: "missed" };
  // Semaine finie (plus rien à faire) et jugée dure à au moins la moitié des
  // séances faites (« Comment c'était ? ») : la suivante reprend la même étape.
  if (left === 0 && done > 0) {
    const from = addDays(toDate(b.startedAt), (week - 1) * WEEK);
    const to = addDays(from, WEEK);
    const hard = (ctx.feels ?? []).filter((f) => f.feel === "hard" && f.date >= from && f.date < to).length;
    if (hard * 2 >= done) return { week, done, planned: inWeek.length, reason: "hard" };
  }
  return null;
}

export type HeldReason = "missed" | "hard";

export type BlockEdit = { status: "ok"; block: ProgramBlock } | { status: "refused"; reason: string };

/**
 * Déplacer une séance du programme (audit du 2026-12-13) : un autre jour de
 * la MÊME semaine, aujourd'hui ou après, sans autre séance du programme ni
 * séance déjà notée ce jour-là ; revérifiée avec les règles de son nouveau
 * jour (« Pas ce jour-là » si elles l'interdisent, raccourcie si elles
 * l'allègent). On ajuste, on ne recalcule jamais le programme. Pur, testé.
 */
export function moveBlockSession(b: ProgramBlock, from: Date, to: Date, ctx: CoachContext, now: Date): BlockEdit {
  const list = b.sessions ?? [];
  const i = list.findIndex((s) => dayDiff(toDate(s.date), startOfDay(from)) === 0);
  if (i < 0) return { status: "refused", reason: t("Cette séance n'est plus dans le programme.") };
  const start = toDate(b.startedAt);
  const weekOf = (d: Date) => Math.floor(dayDiff(start, startOfDay(d)) / WEEK);
  const day = startOfDay(to);
  if (day < startOfDay(now)) return { status: "refused", reason: t("Ce jour est déjà passé.") };
  if (weekOf(day) !== weekOf(toDate(list[i].date))) return { status: "refused", reason: t("Une séance se déplace dans sa semaine.") };
  if (list.some((s, j) => j !== i && dayDiff(toDate(s.date), day) === 0)) return { status: "refused", reason: t("Il y a déjà une séance du programme ce jour-là.") };
  if (ctx.sessions.some((s) => isWork(s) && dayDiff(startOfDay(s.date), day) === 0)) return { status: "refused", reason: t("Une séance est déjà notée ce jour-là.") };
  const moved = { ...list[i], date: isoDate(day) };
  const check = blockSessionCheck({ ...moved, date: day }, ctx);
  if (check.status === "skip") return { status: "refused", reason: t("Pas ce jour-là : {reason}", { reason: check.reason }) };
  const fitted =
    check.status === "lighter"
      ? { ...moved, durationMin: Math.min(moved.durationMin, check.maxDurationMin), intensity: INTENSITY_ORDER.indexOf(moved.intensity) > INTENSITY_ORDER.indexOf(check.maxIntensity) ? check.maxIntensity : moved.intensity }
      : moved;
  const sessions = list.map((s, j) => (j === i ? fitted : s)).sort((x, y) => x.date.localeCompare(y.date));
  return { status: "ok", block: { ...b, sessions, updatedAt: new Date().toISOString() } };
}

/** Séances qui se font en carrière ou au manège, dans l'ordre de préférence. */
const INDOOR_TYPES: readonly SessionType[] = ["DRESSAGE_BASICS", "ASSOUPLISSEMENT", "TRAVAIL_A_PIED"];

/**
 * Remplacer une séance du programme : le même type et la même durée, avec
 * d'autres exercices (la variante suivante qui convient au niveau du
 * cavalier, au matériel et à l'étape du programme), jamais ceux du reste du
 * programme. Pur, testé.
 */
export function replaceBlockSession(b: ProgramBlock, date: Date, ctx: CoachContext, opts: { indoor?: boolean } = {}): BlockEdit {
  const list = b.sessions ?? [];
  const i = list.findIndex((x) => dayDiff(toDate(x.date), startOfDay(date)) === 0);
  if (i < 0) return { status: "refused", reason: t("Cette séance n'est plus dans le programme.") };
  const day = startOfDay(date);
  const c = buildConstraints(buildCoachFacts({ ...ctx, now: new Date(day.getFullYear(), day.getMonth(), day.getDate(), 9) }, day));
  // « Version manège » : une sortie en extérieur devient une séance en carrière
  // ou au manège, du premier type que les règles du jour permettent.
  const indoorType = opts.indoor && list[i].type === "SORTIE_EXTERIEURE" ? INDOOR_TYPES.find((ty) => c.allowedTypes.includes(ty)) : undefined;
  if (opts.indoor && !indoorType) return { status: "refused", reason: t("Pas de version en carrière ou au manège pour cette séance.") };
  const s = indoorType ? { ...list[i], type: indoorType } : list[i];
  const week = Math.max(0, Math.floor(dayDiff(toDate(b.startedAt), day) / WEEK));
  const levels = goalPhases(goalKind(b), b.focus, b.weeks, b.levelShift ?? 0)[week]?.limits?.levels ?? null;
  const used = new Set(list.filter((_, j) => j !== i).map((x) => bodyKey(x.exerciseIds)));
  const current = list[i].exerciseIds.join();
  const variants = SESSION_META[s.type].exerciseVariants.length;
  for (let k = 1; k <= variants * 2; k++) {
    const ids = composeExercises(s.type, k + week, 0, c.riderLevel ?? null, missingKit(c), levels, used, b.skill ?? null);
    if (ids.length && ids.join() !== current) {
      const sessions = list.map((x, j) => (j === i ? { ...s, exerciseIds: ids, retest: undefined } : x));
      return { status: "ok", block: { ...b, sessions, exerciseIds: sessions.flatMap((x) => x.exerciseIds), updatedAt: new Date().toISOString() } };
    }
  }
  return { status: "refused", reason: t("Pas d'autre séance de ce type qui convienne.") };
}

/** Garde seulement ce qui tombe l'un des `days` (tout, sans `days`) : ajuster
 * une séance ne touche au planning que ses jours, jamais tout le reste. Pur, testé. */
export function onDays<T extends { date: Date }>(list: readonly T[], days?: readonly Date[]): T[] {
  if (!days) return [...list];
  return list.filter((x) => days.some((d) => dayDiff(startOfDay(d), startOfDay(x.date)) === 0));
}

/** « Séance du jour faite · ensuite » seulement quand le programme a commencé :
 * avant son premier lundi, une séance notée aujourd'hui n'en fait pas partie,
 * la carte dit « Première séance · lundi … ». Pur, testé. */
export function heroShowsDoneToday(p: Pick<ProgramNow, "doneToday" | "startsOn">): boolean {
  return p.doneToday && !p.startsOn;
}

/**
 * Ce que le cheval a fait d'un programme (décision du 2026-12-14), pour
 * décider du niveau du suivant (programHistory.ts, nextLevelShift) : mené au
 * bout = fini, actif au moins une semaine sur deux (comme le badge) ; jugé
 * dur = « Dur » à au moins la moitié des « Comment c'était ? » donnés pendant
 * le programme (2 au moins). Pur, testé.
 */
export function blockOutcome(b: ProgramBlock, ctx: Pick<CoachContext, "sessions" | "feels">, now: Date): BlockOutcome {
  const sum = blockSummary(b, ctx.sessions);
  const completed = b.status !== "abandoned" && blockEnd(b).getTime() <= now.getTime() && sum.activeWeeks * 2 >= sum.totalWeeks;
  const start = toDate(b.startedAt);
  const end = blockEnd(b);
  const feels = (ctx.feels ?? []).filter((f) => f.date >= start && f.date < end);
  const hard = feels.filter((f) => f.feel === "hard").length;
  return { completed, feltHard: feels.length >= 2 && hard * 2 >= feels.length };
}
