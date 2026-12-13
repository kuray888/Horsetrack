import { bodyKey, bodyKeys } from "@/coach/suggestion";
import { shiftLevels, type LevelRange } from "@/coach/exerciseLevels";
import type { Skill } from "@/coach/exerciseSkills";
import { feelTrend } from "@/today/sessionFeel";
import { SESSION_TYPE_INFO } from "@/coach/exerciseLibrary";
import { addDays, buildCoachFacts, dayDiff, startOfDay, type CoachContext, type CoachSessionInput } from "@/coach/facts";
import { buildConstraints } from "@/coach/constraints";
import { weekPlan, type PhaseLimits, type WeekAvailability, type WeekPlanDay } from "@/coach/weekPlan";
import type { SessionType } from "@/lib/sessionContent";
import { t } from "@/i18n";

/**
 * Programmes de plusieurs semaines (1.4.0) : la préparation complète d'un
 * concours (« concours le 18 décembre ») et la reprise après un arrêt, avec
 * une séance à pied chaque semaine pour la confiance. Chaque semaine est
 * celle du moteur de la semaine (coach/weekPlan.ts, mêmes règles de
 * sécurité pour tous) ; la phase ne fait que les resserrer. Les séances
 * proposées comptent comme faites pour les semaines suivantes (charge,
 * variété). Calculé par le code, sans IA. Pur, testé.
 */
export type ProgramPhaseId =
  | "base" | "specific" | "sharpen" | "competition" | "recovery" | "walk" | "trot" | "back"
  | "fit_start" | "fit_build" | "fit_hold" | "focus_base" | "focus_work" | "breath";
export type ProgramPhase = { id: ProgramPhaseId; title: string; goal: string; limits?: PhaseLimits };
export type ProgramWeek = { weekStart: Date; phase: ProgramPhase; days: WeekPlanDay[] };
export type ChecklistItem = { id: "entry" | "vaccine" | "farrier" | "gear" | "eve" | "after"; date: Date; text: string; past: boolean };
export type Program =
  | { status: "ok"; weeks: ProgramWeek[]; checklist: ChecklistItem[] }
  | { status: "vet" | "pause"; reason: string };

/** Ce qui distingue un bloc des précédents : son rang (0 = le premier) et les
 * exercices déjà vus. Chaque bloc ajoute 5 min aux séances (10 au plus). */
export type BlockOptions = {
  blockIndex?: number;
  avoidExerciseIds?: readonly string[];
  /** Difficulté de départ décalée (programHistory.ts, nextLevelShift). */
  levelShift?: number;
  /** « Tu veux travailler quoi ? » (coach/exerciseSkills.ts) ; absent = un peu de tout. */
  skill?: Skill;
  /** Minutes de la semaine d'avant (suite refaite d'un programme en cours) :
   * la 1re semaine refaite respecte aussi le plafond de +10 %. */
  prevWeekMinutes?: number;
};
export const BLOCK_DURATION_STEP_MIN = 5;
export const BLOCK_DURATION_MAX_BONUS_MIN = 10;

export type ProgramRequest = BlockOptions &
  (| { kind: "competition"; competitionDate: Date; availability: WeekAvailability }
  /** `elapsedWeeks` : semaines de reprise déjà passées (on reprend à la bonne phase). */
  | { kind: "reprise"; weeks: number; elapsedWeeks?: number; availability: WeekAvailability }
  /** Remise en forme, sans échéance : monter doucement en durée et en variété. */
  | { kind: "fitness"; weeks: number; availability: WeekAvailability }
  /** Progresser sur un axe (plat, obstacles, extérieur), sans échéance. */
  | { kind: "focus"; focus: ProgramFocus; weeks: number; availability: WeekAvailability });

export type ProgramFocus = "flat" | "obstacles" | "outdoor" | "groundwork";
export const PROGRAM_FOCUSES: readonly ProgramFocus[] = ["flat", "obstacles", "outdoor", "groundwork"];

/** Ce qu'un axe doit pouvoir proposer pour mériter son nom ; la première
 * séance de chaque semaine d'un programme « progresser » en est toujours (à
 * une séance par semaine, « le plat » ne devient jamais du travail à pied). */
const FOCUS_CORE: Record<ProgramFocus, readonly SessionType[]> = {
  flat: ["DRESSAGE_BASICS", "ASSOUPLISSEMENT"],
  obstacles: ["OBSTACLE", "BARRES_AU_SOL"],
  outdoor: ["SORTIE_EXTERIEURE"],
  groundwork: ["TRAVAIL_A_PIED"],
};

/**
 * Les axes « Progresser » possibles pour ce cheval : ceux dont le cœur est
 * permis par ses règles durables (niveaux, discipline, terrain, santé). Sans
 * cela, « Progresser : les obstacles » sans barres ni obstacles donnait 6
 * semaines sans un seul obstacle. L'état du jour (il boite, charge, météo,
 * concours) n'entre pas en compte : il change d'un jour à l'autre.
 */
export function possibleFocuses(ctx: CoachContext): ProgramFocus[] {
  const later = addDays(startOfDay(ctx.now), 14);
  const lasting: CoachContext = { ...ctx, now: later, sessions: [], appointments: [], forecast: null, checkIn: null, discomfort: null };
  const facts = buildCoachFacts(lasting, later);
  const allowed = buildConstraints({ ...facts, health: { ...facts.health, recent: [], upcoming: [] } }).allowedTypes;
  return PROGRAM_FOCUSES.filter((f) => FOCUS_CORE[f].some((ty) => allowed.includes(ty)));
}

/** Programmes sans date : longueur choisie, bornée. */
export const GOAL_PROGRAM_WEEKS = 6;
export const goalWeeks = (n: number) => Math.max(4, Math.min(8, Math.round(n)));
/** Longueurs proposées ; 6 semaines pour tous, 4 et 8 avec Premium. */
export const GOAL_WEEK_CHOICES = [4, 6, 8] as const;

const FOCUS_TYPES: Record<ProgramFocus, readonly SessionType[]> = {
  // Le plat : pas de travail en côte (renforcement), qui n'en est pas.
  flat: ["DRESSAGE_BASICS", "ASSOUPLISSEMENT", "TRAVAIL_A_PIED", "RECUPERATION"],
  obstacles: ["OBSTACLE", "BARRES_AU_SOL", "DRESSAGE_BASICS", "ASSOUPLISSEMENT", "RECUPERATION"],
  outdoor: ["SORTIE_EXTERIEURE", "RENFORCEMENT", "ASSOUPLISSEMENT", "DRESSAGE_BASICS", "RECUPERATION"],
  // À pied : la relation, le respect, la confiance ; aucune séance montée.
  groundwork: ["TRAVAIL_A_PIED", "RECUPERATION"],
};

/** Bases et reprises : les exercices les plus simples (coach/exerciseLevels.ts). */
const EASY: LevelRange = { min: 1, max: 1 };

/** La dernière semaine souffle : plus courte, jamais soutenue. */
const BREATH: ProgramPhase = {
  id: "breath",
  title: t("Semaine de souffle"),
  goal: t("Plus court et plus léger : il assimile ce que vous avez construit."),
  limits: { maxIntensity: "MEDIUM", maxDurationMin: 40 },
};

function fitnessPhase(index: number, total: number): ProgramPhase {
  if (index === total - 1) return { ...BREATH, limits: { ...BREATH.limits, levels: { min: 1, max: 2 } } };
  if (index < Math.ceil(total / 3))
    return { id: "fit_start", title: t("Reprendre le rythme"), goal: t("Des séances courtes et douces pour installer la régularité."), limits: { maxIntensity: "MEDIUM", maxDurationMin: 40, levels: EASY } };
  // Une remise en forme n'est jamais soutenue : la durée et la régularité
  // font la condition, pas l'intensité ni les exercices les plus exigeants.
  if (index < total - 2) return { id: "fit_build", title: t("Monter en régime"), goal: t("La durée et la variété augmentent peu à peu."), limits: { maxIntensity: "MEDIUM", levels: { min: 1, max: 2 } } };
  return { id: "fit_hold", title: t("Consolider"), goal: t("Garder ce rythme : c'est lui qui fait la condition."), limits: { maxIntensity: "MEDIUM", levels: { min: 2, max: 2 } } };
}

function focusPhase(focus: ProgramFocus, index: number, total: number): ProgramPhase {
  const allowedTypes = FOCUS_TYPES[focus];
  const firstTypes = FOCUS_CORE[focus];
  if (index === total - 1) return { ...BREATH, limits: { ...BREATH.limits, allowedTypes, firstTypes, levels: { min: 1, max: 2 } } };
  const base = Math.ceil(total / 3);
  if (index < base)
    return { id: "focus_base", title: t("Poser les bases"), goal: t("On installe le travail sans forcer : régularité avant intensité."), limits: { allowedTypes, firstTypes, maxIntensity: "MEDIUM", levels: EASY } };
  // La difficulté monte : niveau 2, puis jusqu'au 3 dans la seconde moitié
  // du travail ciblé (si le Galop du cavalier le permet).
  const workIndex = index - base;
  const workWeeks = total - 1 - base;
  const levels: LevelRange = workIndex < Math.ceil(workWeeks / 2) ? { min: 2, max: 2 } : { min: 2, max: 3 };
  return { id: "focus_work", title: t("Travail ciblé"), goal: t("Le cœur du programme : chaque séance sert l'axe choisi."), limits: { allowedTypes, firstTypes, levels } };
}

/** Montée d'une semaine à l'autre dans le travail ciblé. */
const WEEK_DURATION_STEP_MIN = 5;
const WEEK_DURATION_MAX_BONUS_MIN = 10;

/** Préparation la plus longue : au-delà, le concours est trop loin pour que le détail ait un sens. */
export const MAX_PREP_WEEKS = 12;

const monday = (d: Date) => addDays(startOfDay(d), -((d.getDay() + 6) % 7));
const WEEK = 7;

function competitionPhase(weeksBefore: number, competitionDate: Date): ProgramPhase {
  if (weeksBefore < 0)
    return {
      id: "recovery",
      title: t("Récupération"),
      goal: t("Au pas et en extérieur, sans saut : il récupère, tu fais le bilan."),
      limits: { maxIntensity: "MEDIUM", allowedTypes: ["DRESSAGE_BASICS", "ASSOUPLISSEMENT", "SORTIE_EXTERIEURE", "TRAVAIL_A_PIED", "RECUPERATION"] },
    };
  if (weeksBefore === 0)
    return {
      id: "competition",
      title: t("Semaine du concours"),
      goal: t("Garder de la fraîcheur : séances légères, détente la veille."),
      limits: { maxIntensity: "MEDIUM", anchorDay: addDays(startOfDay(competitionDate), -1) },
    };
  if (weeksBefore === 1) return { id: "sharpen", title: t("Mise au point"), goal: t("Séances plus courtes : on révise ce qui est acquis, rien de nouveau."), limits: { maxDurationMin: 45 } };
  if (weeksBefore <= 3) return { id: "specific", title: t("Travail spécifique"), goal: t("Le travail de ta discipline, au niveau du concours.") };
  return { id: "base", title: t("Les bases"), goal: t("Condition et variété : plat, extérieur, assouplissements.") };
}

function reprisePhase(index: number, total: number): ProgramPhase {
  if (index === 0)
    return {
      id: "walk",
      title: t("Pas et travail à pied"),
      goal: t("Retrouver vos repères : à pied d'abord, puis au pas, 30 min au plus."),
      limits: { allowedTypes: ["TRAVAIL_A_PIED", "ASSOUPLISSEMENT", "RECUPERATION"], maxIntensity: "LOW", maxDurationMin: 30, firstType: "TRAVAIL_A_PIED", levels: EASY },
    };
  if (index === total - 1)
    return {
      id: "back",
      title: t("Retour au travail habituel"),
      goal: t("Le plat et les barres au sol reviennent ; pas encore d'obstacle."),
      limits: { allowedTypes: ["TRAVAIL_A_PIED", "ASSOUPLISSEMENT", "DRESSAGE_BASICS", "BARRES_AU_SOL", "SORTIE_EXTERIEURE", "RECUPERATION"], maxIntensity: "MEDIUM", maxDurationMin: 45, firstType: "TRAVAIL_A_PIED", levels: { min: 1, max: 2 } },
    };
  return {
    id: "trot",
    title: t("Pas et trot"),
    goal: t("Le trot revient peu à peu ; une séance à pied pour la confiance."),
    limits: { allowedTypes: ["TRAVAIL_A_PIED", "ASSOUPLISSEMENT", "DRESSAGE_BASICS", "SORTIE_EXTERIEURE", "RECUPERATION"], maxIntensity: "MEDIUM", maxDurationMin: 40, firstType: "TRAVAIL_A_PIED", levels: EASY },
  };
}

/** Les phases d'un programme sans échéance de `n` semaines. */
export function goalPhases(kind: "fitness" | "focus", focus: ProgramFocus | undefined, n: number, levelShift = 0): ProgramPhase[] {
  return Array.from({ length: n }, (_, i) => {
    const phase = kind === "fitness" ? fitnessPhase(i, n) : focusPhase(focus ?? "flat", i, n);
    if (!levelShift || !phase.limits?.levels) return phase;
    let levels = shiftLevels(phase.limits.levels, levelShift);
    // La remise en forme ne monte jamais au niveau 3.
    if (kind === "fitness") levels = { min: Math.min(levels.min, 2) as 1 | 2, max: Math.min(levels.max, 2) as 1 | 2 };
    return { ...phase, limits: { ...phase.limits, levels } };
  });
}

export function buildProgram(ctx: CoachContext, req: ProgramRequest): Program {
  const thisWeek = monday(ctx.now);
  let starts: Date[];
  let phases: ProgramPhase[];
  let appointments = ctx.appointments;
  if (req.kind === "competition") {
    const compWeek = monday(req.competitionDate);
    const first = new Date(Math.max(thisWeek.getTime(), addDays(compWeek, -MAX_PREP_WEEKS * WEEK).getTime()));
    const count = Math.max(0, Math.round(dayDiff(first, compWeek) / WEEK)) + 2;
    starts = Array.from({ length: count }, (_, i) => addDays(first, i * WEEK));
    phases = starts.map((s) => competitionPhase(Math.round(dayDiff(s, compWeek) / WEEK), req.competitionDate));
    // Le concours compte dans les règles (veille, jour J, lendemain), même
    // s'il n'est pas encore noté au planning.
    if (!appointments.some((a) => a.type === "concours" && dayDiff(a.date, req.competitionDate) === 0)) {
      appointments = [...appointments, { type: "concours", date: startOfDay(req.competitionDate), endDate: null, nextDueDate: null }];
    }
  } else if (req.kind === "fitness" || req.kind === "focus") {
    const n = goalWeeks(req.weeks);
    phases = goalPhases(req.kind, req.kind === "focus" ? req.focus : undefined, n, req.levelShift ?? 0);
    // Plus aucune séance possible cette semaine (fin de semaine, objectif déjà
    // atteint) : le programme commence lundi prochain, pour ne pas perdre une
    // de ses semaines à vide.
    // Pareil si la semaine suivante est déjà remplie par son planning (commencé
    // un dimanche, séances déjà prévues) : on regarde jusqu'à deux semaines plus loin.
    const isEmpty = (weekStart: Date) => {
      const plan = weekPlan(ctx, { weekStart, availability: req.availability, phase: phases[0].limits });
      return plan.status === "ok" && !plan.days.some((d) => d.kind === "session");
    };
    let from = thisWeek;
    for (let k = 0; k < 2 && isEmpty(from); k++) from = addDays(from, WEEK);
    starts = Array.from({ length: n }, (_, i) => addDays(from, i * WEEK));
  } else {
    const n = Math.max(1, Math.min(8, Math.round(req.weeks)));
    const done = Math.max(0, Math.min(n - 1, Math.floor(req.elapsedWeeks ?? 0)));
    starts = Array.from({ length: n - done }, (_, i) => addDays(thisWeek, i * WEEK));
    phases = starts.map((_, i) => reprisePhase(i + done, n));
  }

  const planned = planWeeks({ ...ctx, appointments }, starts, phases, req.availability, req);
  if (planned.status !== "ok") return planned;
  const weeks = req.kind === "fitness" || req.kind === "focus" ? withRetest(planned.weeks) : planned.weeks;
  return { status: "ok", weeks, checklist: req.kind === "competition" ? competitionChecklist(req.competitionDate, ctx.now) : [] };
}

/**
 * Progression visible (décision du 2026-12-11) : dans l'avant-dernière
 * semaine d'un programme sans échéance (la dernière est « de souffle »), la
 * première séance d'un type déjà fait en semaine 1 reprend le MÊME corps
 * d'exercices, pour voir le chemin parcouru (`retest`). Même type, donc mêmes
 * règles de sécurité ; durée et intensité restent celles de la semaine.
 * Seulement à partir de 4 semaines.
 */
const GROUND_OR_REST = new Set<string>(["TRAVAIL_A_PIED", "RECUPERATION"]);
const sessionTypeOf = (d: ProgramWeek["days"][number]) => (d.kind === "session" ? (d.suggestion.sessionType ?? "") : "");

export function withRetest(weeks: ProgramWeek[]): ProgramWeek[] {
  if (weeks.length < 4) return weeks;
  const firstWeek = new Map<string, string[]>();
  for (const d of weeks[0].days) {
    if (d.kind === "session" && d.suggestion.sessionType && !firstWeek.has(d.suggestion.sessionType)) firstWeek.set(d.suggestion.sessionType, d.suggestion.exerciseIds);
  }
  return retestWeek(weeks, weeks.length - 2, firstWeek);
}

/** La reprise dans la semaine `target` de `weeks`, d'après les séances de la
 * semaine 1 (type → exercices). Sert aussi à « Adapter la suite » d'un bloc
 * (coach/programBlock.ts), dont la semaine 1 est dans la photo. */
export function retestWeek(weeks: ProgramWeek[], target: number, firstWeek: ReadonlyMap<string, readonly string[]>): ProgramWeek[] {
  if (target < 0 || target >= weeks.length) return weeks;
  // Une séance montée d'abord : revoir le travail à pied ou une récupération montre peu le progrès.
  const candidates = weeks[target].days
    .map((d, i) => ({ d, i }))
    .filter(({ d }) => d.kind === "session" && !!d.suggestion.sessionType && firstWeek.get(d.suggestion.sessionType)?.length === d.suggestion.exerciseIds.length)
    .sort((a, b) => Number(GROUND_OR_REST.has(sessionTypeOf(a.d))) - Number(GROUND_OR_REST.has(sessionTypeOf(b.d))) || a.i - b.i);
  const pick = candidates[0]?.i ?? -1;
  const days = weeks[target].days.map((d, index) => {
    if (index !== pick || d.kind !== "session" || !d.suggestion.sessionType) return d;
    const before = firstWeek.get(d.suggestion.sessionType)!;
    // L'échauffement et le retour au calme restent ceux de la semaine ; le corps revient.
    const ids = d.suggestion.exerciseIds.map((id, i) => (i === 0 || i === d.suggestion.exerciseIds.length - 1 ? id : before[i]));
    return {
      ...d,
      suggestion: { ...d.suggestion, exerciseIds: ids, retest: true, reason: `${d.suggestion.reason} ${t("On reprend les exercices de la semaine 1 : regarde le progrès.")}` },
    };
  });
  return weeks.map((w, i) => (i === target ? { ...w, days } : w));
}

/** Les étapes datées autour du concours. Des repères : le règlement FFE et
 * le livret font foi. */
export function competitionChecklist(competitionDate: Date, now: Date): ChecklistItem[] {
  const day = startOfDay(competitionDate);
  const today = startOfDay(now);
  const items: [ChecklistItem["id"], number, string][] = [
    ["entry", -21, t("Engagement : vérifie la date de clôture sur FFE Compet.")],
    ["vaccine", -14, t("Vaccins : son livret doit être à jour pour entrer sur le terrain.")],
    ["farrier", -10, t("Maréchal : la ferrure une à deux semaines avant, pas la veille.")],
    ["gear", -3, t("Matériel et papiers : livret, licence, tenue, harnachement propre.")],
    ["eve", -1, t("La veille : van, eau, foin, trousse de secours, et une détente légère.")],
    ["after", 1, t("Le lendemain : récupération au pas, et note son résultat.")],
  ];
  return items.map(([id, offset, text]) => {
    const date = addDays(day, offset);
    return { id, date, text, past: dayDiff(today, date) < 0 };
  });
}

/** Rappels de la check-list (« Me rappeler chaque étape ») : à 9 h le jour
 * de chaque étape encore à venir. Demandés par le cavalier sur l'écran du
 * programme, annulés s'il les retire. */
export function checklistReminders(list: readonly ChecklistItem[], horseName: string, now: Date): { at: Date; title: string; body: string }[] {
  const name = horseName.trim() || t("ton cheval");
  return list
    .map((item) => ({ at: new Date(item.date.getFullYear(), item.date.getMonth(), item.date.getDate(), 9), title: t("Concours de {name}", { name }), body: item.text }))
    .filter((r) => r.at > now);
}

/** Les semaines d'un programme, une par une : chacune est celle du moteur de
 * la semaine, resserrée par sa phase ; les séances proposées comptent comme
 * faites pour les suivantes (charge, variété). Sert aussi à refaire la suite
 * d'un bloc en cours (coach/programBlock.ts). */
export function planWeeks(
  ctx: CoachContext,
  starts: readonly Date[],
  phases: readonly ProgramPhase[],
  availability: WeekAvailability,
  options: BlockOptions
): { status: "ok"; weeks: ProgramWeek[] } | { status: "vet" | "pause"; reason: string } {
  const req = options;
  const appointments = ctx.appointments;
  // Séances jugées surtout « Dur » ces 6 semaines : le bloc garde la durée du
  // précédent, sans les 5 min de plus (today/sessionFeel.ts).
  const hold = feelTrend(ctx.feels, ctx.now) === "hard" ? 1 : 0;
  const block = {
    durationBonusMin: Math.min(BLOCK_DURATION_MAX_BONUS_MIN, Math.max(0, (req.blockIndex ?? 0) - hold) * BLOCK_DURATION_STEP_MIN),
    rotationOffset: Math.max(0, req.blockIndex ?? 0),
    // Les corps de séance du bloc précédent ne reviennent pas non plus.
    usedBodies: new Set<string>(bodyKeys(req.avoidExerciseIds ?? [])),
    ...(req.skill ? { skill: req.skill } : {}),
  };
  const planned: CoachSessionInput[] = [];
  const weeks: ProgramWeek[] = [];
  let prevMinutes = req.prevWeekMinutes ?? 0;
  for (const [i, weekStart] of starts.entries()) {
    // Le travail ciblé monte un peu chaque semaine (décision du 2026-12-14) :
    // +5 min par séance à la 2e semaine ciblée, +10 à la 3e, jamais au-delà
    // des limites du jour ni de sa durée par séance (weekPlan), ni de +10 %
    // d'une semaine à l'autre (capWeeklyLoad).
    const workBefore = phases.slice(0, i).filter((ph) => ph.id === "focus_work").length;
    const weekBonus = phases[i].id === "focus_work" ? Math.min(WEEK_DURATION_MAX_BONUS_MIN, workBefore * WEEK_DURATION_STEP_MIN) : 0;
    const weekBlock = weekBonus ? { ...block, durationBonusMin: block.durationBonusMin + weekBonus } : block;
    const plan = weekPlan({ ...ctx, appointments, sessions: [...ctx.sessions, ...planned] }, { weekStart, availability, phase: phases[i].limits, block: weekBlock });
    if (plan.status !== "ok") return plan;
    // Jamais plus de 10 % de travail en plus d'une semaine du programme à l'autre.
    // La semaine de départ sert de référence, et une semaine commencée en
    // cours de route (dimanche : un jour seulement) ne dit rien de la charge
    // d'une vraie semaine : la 1re semaine pleine devient alors la référence,
    // sinon tout le programme était écrasé vers 20 min.
    const firstPartial = !req.prevWeekMinutes && startOfDay(ctx.now).getTime() > startOfDay(starts[0]).getTime();
    const isReference = !req.prevWeekMinutes && (i === 0 || (i === 1 && firstPartial));
    const days = isReference ? plan.days : capWeeklyLoad(plan.days, prevMinutes);
    prevMinutes = weekMinutes(days);
    weeks.push({ weekStart, phase: phases[i], days });
    for (const d of days) {
      if (d.kind !== "session" || !d.suggestion.sessionType) continue;
      block.usedBodies.add(bodyKey(d.suggestion.exerciseIds));
      planned.push({
        date: d.date,
        activityType: SESSION_TYPE_INFO[d.suggestion.sessionType as SessionType].activity,
        durationMinutes: d.suggestion.durationMin,
        intensity: d.suggestion.intensity.toLowerCase() as "low" | "medium" | "high",
        completed: true,
      });
    }
  }
  return { status: "ok", weeks };
}

/** Le plafond de charge : +10 % de minutes de travail d'une semaine à l'autre. */
export const MAX_WEEKLY_LOAD_GROWTH = 0.1;
/** Une séance raccourcie par le plafond ne descend pas sous 20 min. */
const MIN_CAPPED_SESSION_MIN = 20;

/** Minutes de travail d'une semaine (le repos ne compte pas). */
export function weekMinutes(days: readonly WeekPlanDay[]): number {
  return days.reduce((n, d) => n + (d.kind === "session" && !d.suggestion.rest ? d.suggestion.durationMin : 0), 0);
}

/**
 * Règle de sécurité codée en dur (audit du 2026-12-13) : une semaine du
 * programme ne dépasse jamais de plus de 10 % les minutes de la semaine
 * d'avant. Les séances trop longues sont raccourcies (la plus longue
 * d'abord, à la minute), jamais sous 20 min ; ne fait que raccourcir.
 * La 1re semaine n'est pas plafonnée : ce qui a été noté avant est souvent
 * incomplet. Pur, testé.
 */
export function capWeeklyLoad(days: readonly WeekPlanDay[], prevMinutes: number): WeekPlanDay[] {
  if (prevMinutes <= 0) return [...days];
  const cap = Math.floor(prevMinutes * (1 + MAX_WEEKLY_LOAD_GROWTH));
  const out = days.map((d) => (d.kind === "session" ? { ...d, suggestion: { ...d.suggestion } } : d));
  let excess = weekMinutes(out) - cap;
  while (excess > 0) {
    // La séance la plus longue qui peut encore raccourcir.
    const longest = out
      .filter((d): d is Extract<WeekPlanDay, { kind: "session" }> => d.kind === "session" && !d.suggestion.rest && d.suggestion.durationMin > MIN_CAPPED_SESSION_MIN)
      .sort((a, b) => b.suggestion.durationMin - a.suggestion.durationMin)[0];
    if (!longest) break;
    const cut = Math.min(excess, longest.suggestion.durationMin - MIN_CAPPED_SESSION_MIN, 5);
    longest.suggestion.durationMin -= cut;
    excess -= cut;
  }
  return out;
}

/** Le nombre de séances d'une semaine « normale » du programme : la médiane,
 * pour qu'une semaine de départ partielle ou une semaine de souffle plus
 * légère ne tire pas le chiffre de la couverture (« 2 » quand on en a réglé 3). */
export function typicalSessionsPerWeek(counts: readonly number[]): number {
  const sorted = counts.filter((n) => n > 0).sort((a, b) => a - b);
  if (sorted.length === 0) return 0;
  const mid = sorted.length / 2;
  return sorted.length % 2 ? sorted[Math.floor(mid)] : Math.ceil((sorted[mid - 1] + sorted[mid]) / 2);
}
