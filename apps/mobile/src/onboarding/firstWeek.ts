import type { CoachContext } from "@/coach/facts";
import { weekPlan, type WeekPlan, type WeekPlanDay } from "@/coach/weekPlan";
import type { Availability } from "@/coach/availability";
import { targetWeekStart } from "@/planning/repeatWeek";
import { defaultWeeklyTarget } from "@/today/weekNeeds";
import { RIDER_LEVEL_TO_HORSE_LEVEL } from "@/onboarding/options";
import { firstActionDate, type FirstActionDraft } from "@/onboarding/firstAction";
import type { HorseDraft, RiderDraft } from "@/onboarding/store";
import { LANG, t } from "@/i18n";

/**
 * « Sa première semaine » (1.4.0, page 1 du paywall d'onboarding, coach de la
 * semaine) : la semaine préparée à partir des seules réponses de
 * l'onboarding, avec le moteur du coach (coach/weekPlan.ts). La première
 * séance est montrée en détail (offerte). Pur, testé.
 */
export function onboardingFirstWeek({
  horse,
  rider,
  firstAction,
  availability,
  now,
}: {
  horse: HorseDraft;
  rider: RiderDraft;
  firstAction: FirstActionDraft | null;
  availability: Availability;
  now: Date;
}): { plan: WeekPlan; first: Extract<WeekPlanDay, { kind: "session" }> | null; weekStart: Date } {
  const ctx = onboardingCoachContext({ horse, rider, firstAction, now });
  const weekStart = targetWeekStart(now);
  const plan = weekPlan(ctx, { weekStart, availability: { ...availability, target: defaultWeeklyTarget(horse.workload) } });
  const first = plan.status === "ok" ? (plan.days.find((d): d is Extract<WeekPlanDay, { kind: "session" }> => d.kind === "session") ?? null) : null;
  return { plan, first, weekStart };
}

/** Le contexte du coach tiré des seules réponses de l'onboarding (cheval,
 * cavalier, première action) : sert à « Sa première semaine » et aux
 * objectifs possibles (« Qu'est-ce que tu cherches avec … ? »). */
export function onboardingCoachContext({
  horse,
  rider,
  firstAction,
  now,
}: {
  horse: HorseDraft;
  rider: RiderDraft;
  firstAction: FirstActionDraft | null;
  now: Date;
}): CoachContext {
  const actionDate = firstAction ? firstActionDate(firstAction, now) : null;
  return {
    now,
    lang: LANG,
    horse: {
      birthYear: horse.birthYear,
      sex: horse.sex,
      heightCm: horse.heightCm,
      // Pas encore saisis : ceux du cavalier, comme à la fin de l'onboarding.
      discipline: horse.discipline ?? rider.mainDiscipline ?? "LEISURE",
      level: horse.level ?? (rider.level ? RIDER_LEVEL_TO_HORSE_LEVEL[rider.level] : "CLUB"),
      fitnessLevel: horse.fitnessLevel,
      workload: horse.workload,
      healthConditions: horse.healthConditions,
      injuries: horse.injuries.map((i) => ({ id: i.localId, type: i.type, occurredAt: i.occurredAt, recoveryStatus: i.recoveryStatus, note: i.note })),
      weaknesses: horse.weaknesses,
      strengths: horse.strengths,
      temperament: horse.temperament,
    },
    rider: { level: rider.level, goal: rider.primaryGoal, discipline: rider.mainDiscipline },
    sessions:
      firstAction?.kind === "session" && actionDate
        ? [{ date: actionDate, activityType: firstAction.activity, durationMinutes: null, intensity: null, completed: false }]
        : [],
    appointments: firstAction?.kind === "care" && actionDate ? [{ type: firstAction.careType, date: actionDate, nextDueDate: null }] : [],
    journal: [],
    expenses: [],
    weights: [],
    forecast: null,
    partnerDays: [],
  };
}

/**
 * « Ce qu'on a pris en compte » (1.4.0) : au-dessus de sa première semaine,
 * des lignes cochées une à une, tirées des seules réponses et du plan
 * calculé — jamais une promesse que le plan ne tient pas.
 */
export function firstWeekChecks({
  plan,
  weekdays,
  minutes,
  reopening,
}: {
  plan: WeekPlan;
  weekdays: readonly number[];
  minutes: number;
  reopening: boolean;
}): string[] {
  if (plan.status !== "ok") return [];
  const sessions = plan.days.filter((d): d is Extract<WeekPlanDay, { kind: "session" }> => d.kind === "session");
  const longest = Math.max(0, ...sessions.map((d) => d.suggestion.durationMin));
  const checks: string[] = [];
  if (weekdays.length > 0) checks.push(weekdays.length === 1 ? t("Ton jour libre de la semaine") : t("Tes {n} jours libres de la semaine", { n: weekdays.length }));
  if (longest > 0) checks.push(t("Des séances de {n} min au plus", { n: Math.min(longest, minutes) }));
  checks.push(reopening ? t("Une reprise en douceur, adaptée à sa forme") : t("Le travail adapté à sa forme et à son niveau"));
  if (plan.days.some((d) => d.kind === "competition")) checks.push(t("Son concours, avec une veille plus légère"));
  if (plan.days.some((d) => d.kind === "rest" || d.kind === "free")) checks.push(t("Au moins un jour sans monter"));
  return checks;
}
