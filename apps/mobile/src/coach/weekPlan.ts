import type { LevelRange } from "@/coach/exerciseLevels";
import { DISCOMFORT_MAX_DAYS } from "@/today/discomfort";
import type { Skill } from "@/coach/exerciseSkills";
import type { Lang } from "@/i18n";
import { SESSION_TYPE_INFO } from "@/coach/exerciseLibrary";
import { allowedExercises, buildConstraints, type AllowedExercise, type CoachConstraints } from "@/coach/constraints";
import { addDays, buildCoachFacts, dayDiff, isoDate, isWork, startOfDay, type CoachContext, type CoachFacts, type CoachSessionInput } from "@/coach/facts";
import { codeSuggestion, type CoachSuggestion } from "@/coach/suggestion";
import type { SessionType } from "@/lib/sessionContent";
import { t } from "@/i18n";

/**
 * La semaine préparée pour le cheval (1.4.0, décision du 2026-12-08) : le
 * moteur de « Ta prochaine séance » (faits → contraintes → suggestion),
 * appliqué jour par jour. Calculé par le code, sans IA : gratuit à faire
 * tourner, hors ligne, et chaque choix a sa raison. Logique pure, testée
 * (weekPlan.test.ts).
 *
 * Mêmes règles de sécurité pour tout le monde (blessure, repos, concours,
 * soins, météo, charge) : le Premium ne change que ce qu'on VOIT du plan,
 * jamais ce qu'il permet.
 */

export type WeekAvailability = {
  /** Jours ISO où le cavalier peut monter (1 = lundi … 7 = dimanche). */
  weekdays: number[];
  /** Temps disponible par séance. */
  minutes: number;
  /** Jours de travail visés dans la semaine (objectif « Bouger »). */
  target: number;
};

export type WeekPlanDay =
  | { date: Date; kind: "past" }
  /** Une séance déjà prévue ou faite : comptée, jamais doublée. */
  | { date: Date; kind: "planned" }
  /** `facts` et `constraints` : ceux de ce jour, envoyés au coach (Premium)
   * pour qu'il compose la semaine et que le serveur revérifie chaque jour. */
  | { date: Date; kind: "session"; suggestion: CoachSuggestion; facts: CoachFacts; constraints: CoachConstraints }
  /** Jour de concours : pas de séance de travail en plus. */
  | { date: Date; kind: "competition" }
  /** Jour choisi mais où les règles imposent le repos (charge…). */
  | { date: Date; kind: "rest"; reason: string }
  | { date: Date; kind: "free" };

export type WeekPlan =
  | { status: "ok"; days: WeekPlanDay[] }
  /** Blessure en cours de soins : le vétérinaire décide du travail. */
  | { status: "vet"; reason: string }
  /** Cheval au repos (vacances, retraite) : son carnet seulement. */
  | { status: "pause"; reason: string };

/**
 * Limites d'une phase de programme (coach/program.ts : préparation d'un
 * concours, reprise) : elles ne font que RESSERRER les règles de sécurité,
 * jamais les élargir. `firstType` : la première séance de la semaine (ex. à
 * pied pour la confiance), si les règles l'autorisent.
 */
export type PhaseLimits = {
  allowedTypes?: readonly SessionType[];
  maxIntensity?: CoachConstraints["maxIntensity"];
  maxDurationMin?: number;
  firstType?: SessionType;
  /** Types possibles pour la première séance de la semaine : le cœur d'un
   * programme « progresser » (à une séance par semaine, elle seule sert
   * l'axe). Ignoré si aucun n'est permis ce jour-là. */
  firstTypes?: readonly SessionType[];
  /** Difficulté du corps de séance pour cette phase (coach/exerciseLevels.ts). */
  levels?: LevelRange;
  /** Jour à garder en priorité s'il est possible (la veille d'un concours :
   * la détente), même quand l'objectif ne laisse qu'une séance. */
  anchorDay?: Date;
};

const INTENSITY_RANK = { LOW: 0, MEDIUM: 1, HIGH: 2 } as const;

export function tightenConstraints(c: CoachConstraints, phase: PhaseLimits | undefined, first: boolean): CoachConstraints {
  if (!phase) return c;
  let allowedTypes = phase.allowedTypes ? c.allowedTypes.filter((ty) => phase.allowedTypes!.includes(ty)) : c.allowedTypes;
  if (first && phase.firstType && allowedTypes.includes(phase.firstType)) allowedTypes = [phase.firstType];
  if (first && phase.firstTypes) {
    const core = allowedTypes.filter((ty) => phase.firstTypes!.includes(ty));
    if (core.length) allowedTypes = core;
  }
  const maxIntensity =
    phase.maxIntensity && INTENSITY_RANK[phase.maxIntensity] < INTENSITY_RANK[c.maxIntensity] ? phase.maxIntensity : c.maxIntensity;
  const maxDurationMin = Math.min(c.maxDurationMin, phase.maxDurationMin ?? c.maxDurationMin);
  return { ...c, allowedTypes, maxIntensity, maxDurationMin, minDurationMin: Math.min(c.minDurationMin, maxDurationMin), ...(phase.levels ? { exerciseLevels: phase.levels } : {}) };
}

const isoWeekday = (d: Date) => ((d.getDay() + 6) % 7) + 1;

/** `n` jours parmi `days` (triés), le plus étalés possible. */
export function spreadDays(days: Date[], n: number): Date[] {
  if (n <= 0 || days.length === 0) return [];
  if (n >= days.length) return days;
  if (n === 1) return [days[0]];
  const picked = new Set<number>();
  for (let i = 0; i < n; i++) picked.add(Math.round((i * (days.length - 1)) / (n - 1)));
  return days.filter((_, i) => picked.has(i));
}

/** Ce qui change d'un bloc de programme à l'autre (coach/program.ts). */
export type BlockVariation = {
  /** Minutes en plus par séance (borné par les règles de sécurité du jour). */
  durationBonusMin?: number;
  /** Rang du bloc : décale la rotation des exercices d'un bloc à l'autre. */
  rotationOffset?: number;
  /** Corps de séance déjà donnés dans le bloc (bodyKey) : ils ne reviennent pas. */
  usedBodies?: ReadonlySet<string>;
  /** « Tu veux travailler quoi ? » (coach/exerciseSkills.ts). */
  skill?: Skill;
};

export function weekPlan(ctx: CoachContext, opts: { weekStart: Date; availability: WeekAvailability; phase?: PhaseLimits; block?: BlockVariation }): WeekPlan {
  const { horse } = ctx;
  if (horse.injuries.some((i) => i.recoveryStatus === "IN_PROGRESS")) {
    return { status: "vet", reason: t("Blessé ou en soins : c'est le vétérinaire qui décide du travail. Son carnet reste à jour.") };
  }
  if (horse.fitnessLevel === "RESTING") {
    return { status: "pause", reason: t("Au repos : pas de séance à préparer. Son carnet et ses rappels restent à jour.") };
  }

  const weekStart = startOfDay(opts.weekStart);
  const week = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  // Après 20 h, aujourd'hui est déjà passé pour une séance.
  const firstOpen = ctx.now.getHours() >= 20 ? addDays(ctx.now, 1) : startOfDay(ctx.now);
  const sessionOn = (day: Date) => ctx.sessions.some((s) => isWork(s) && dayDiff(s.date, day) === 0);
  const competitionOn = (day: Date) =>
    ctx.appointments.some((a) => a.type === "concours" && dayDiff(a.date, day) >= 0 && dayDiff(day, a.endDate ?? a.date) >= 0);

  // Ce qui est déjà fait ou prévu cette semaine compte dans l'objectif.
  const alreadyPlanned = week.filter(sessionOn).length;
  const candidates = week.filter(
    (day) =>
      dayDiff(firstOpen, day) >= 0 &&
      opts.availability.weekdays.includes(isoWeekday(day)) &&
      !ctx.partnerDays.includes(isoWeekday(day)) &&
      !sessionOn(day) &&
      !competitionOn(day)
  );
  const wanted = Math.max(0, opts.availability.target - alreadyPlanned);
  const anchor = opts.phase?.anchorDay ? candidates.find((c) => dayDiff(c, opts.phase!.anchorDay!) === 0) : undefined;
  const chosen =
    anchor && wanted > 0
      ? [...spreadDays(candidates.filter((c) => c !== anchor), wanted - 1), anchor].sort((a, b) => a.getTime() - b.getTime())
      : spreadDays(candidates, wanted);

  // Jour par jour, dans l'ordre : les séances proposées avant comptent comme
  // faites (charge, variété), et les séances déjà prévues aussi.
  const planned: CoachSessionInput[] = [];
  const weekTypes: SessionType[] = [];
  const result = new Map<number, WeekPlanDay>();
  for (const day of chosen) {
    const sessions: CoachSessionInput[] = [
      ...ctx.sessions.map((s) => (!s.completed && dayDiff(s.date, day) > 0 ? { ...s, completed: true } : s)),
      ...planned,
    ];
    // Calculé « comme si on était ce jour-là » : charge, concours, soins et
    // météo sont alors relatifs à ce jour.
    // Une gêne vaut jusqu'à 21 jours après son début, pas pour toute la suite d'un programme.
    const discomfort = ctx.discomfort && ctx.discomfort.days + Math.max(0, dayDiff(ctx.now, day)) <= DISCOMFORT_MAX_DAYS ? ctx.discomfort : null;
    const dayCtx: CoachContext = { ...ctx, discomfort, now: new Date(day.getFullYear(), day.getMonth(), day.getDate(), 9), sessions };
    const facts = buildCoachFacts(dayCtx, day);
    const constraints = tightenConstraints(buildConstraints(facts), opts.phase, weekTypes.length === 0);
    // Hors bloc, « Ce qui a coincé ? » (today/workOn.ts) guide le choix des
    // exercices ; un bloc garde la compétence de sa photo, choisie à son début.
    const skill = opts.block ? opts.block.skill : (ctx.workOn ?? undefined);
    const s = codeSuggestion(facts, constraints, weekTypes, { offset: opts.block?.rotationOffset, avoid: opts.block?.usedBodies, skill });
    if (s.rest || !s.sessionType) {
      result.set(day.getTime(), { date: day, kind: "rest", reason: s.reason });
      continue;
    }
    // Le bonus d'un bloc ne dépasse jamais la limite du jour (charge, phase, soins).
    const grown = Math.min(constraints.maxDurationMin, s.durationMin + (opts.block?.durationBonusMin ?? 0));
    const durationMin = Math.max(Math.min(grown, opts.availability.minutes), Math.min(constraints.minDurationMin, opts.availability.minutes));
    const suggestion = { ...s, durationMin };
    result.set(day.getTime(), { date: day, kind: "session", suggestion, facts, constraints });
    weekTypes.push(s.sessionType);
    planned.push({
      date: day,
      activityType: SESSION_TYPE_INFO[s.sessionType].activity,
      durationMinutes: durationMin,
      intensity: s.intensity.toLowerCase() as "low" | "medium" | "high",
      completed: true,
    });
  }

  return {
    status: "ok",
    days: week.map((day): WeekPlanDay => {
      const picked = result.get(day.getTime());
      if (picked) return picked;
      if (dayDiff(firstOpen, day) < 0) return { date: day, kind: "past" };
      if (competitionOn(day)) return { date: day, kind: "competition" };
      if (sessionOn(day)) return { date: day, kind: "planned" };
      return { date: day, kind: "free" };
    }),
  };
}

// --- Semaine composée par le coach (Premium) --------------------------------

/** Corps de /api/coach/week : les jours de séance du code, chacun avec SES
 * contraintes et sa séance de repli, les faits du premier jour (sans nom ni
 * texte libre, cf. coach/facts.ts) et les exercices autorisés de la semaine. */
export function weekRequestBody(plan: Extract<WeekPlan, { status: "ok" }>, opts: { horseId: string; lang: Lang; weekStart: Date }) {
  const sessions = plan.days.filter((d): d is Extract<WeekPlanDay, { kind: "session" }> => d.kind === "session");
  const exercises = new Map<string, AllowedExercise>();
  for (const d of sessions) for (const e of allowedExercises(d.constraints)) exercises.set(e.id, e);
  return {
    horseId: opts.horseId,
    lang: opts.lang,
    weekStart: isoDate(opts.weekStart),
    facts: sessions[0]?.facts ?? {},
    days: sessions.map((d) => ({
      targetDate: d.suggestion.targetDate,
      constraints: {
        restRequired: d.constraints.restRequired,
        allowedTypes: d.constraints.allowedTypes,
        maxIntensity: d.constraints.maxIntensity,
        minDurationMin: d.constraints.minDurationMin,
        maxDurationMin: d.constraints.maxDurationMin,
        rules: d.constraints.rules.map((r) => r.text),
      },
      fallback: d.suggestion,
    })),
    allowedExercises: [...exercises.values()],
  };
}

/** Les séances composées par le coach remplacent celles du code, jour par
 * jour. Les jours restent ceux du code : un « repos » du coach ne retire
 * jamais une séance que le cavalier a prévu de faire. */
export function mergeWeek(plan: Extract<WeekPlan, { status: "ok" }>, aiDays: CoachSuggestion[]): Extract<WeekPlan, { status: "ok" }> {
  const byDate = new Map(aiDays.filter((d) => d.source === "ai" && !d.rest && d.sessionType).map((d) => [d.targetDate, d]));
  return {
    ...plan,
    days: plan.days.map((d) => {
      if (d.kind !== "session") return d;
      const ai = byDate.get(d.suggestion.targetDate);
      return ai ? { ...d, suggestion: ai } : d;
    }),
  };
}
