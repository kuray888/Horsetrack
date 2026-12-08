import type { CoachContext } from "@/coach/facts";
import { weekPlan, type WeekPlan, type WeekPlanDay } from "@/coach/weekPlan";
import type { Availability } from "@/coach/availability";
import { targetWeekStart } from "@/planning/repeatWeek";
import { defaultWeeklyTarget } from "@/today/weekNeeds";
import { RIDER_LEVEL_TO_HORSE_LEVEL } from "@/onboarding/options";
import { firstActionDate, type FirstActionDraft } from "@/onboarding/firstAction";
import type { HorseDraft, RiderDraft } from "@/onboarding/store";
import { LANG } from "@/i18n";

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
  const actionDate = firstAction ? firstActionDate(firstAction, now) : null;
  const ctx: CoachContext = {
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
  const weekStart = targetWeekStart(now);
  const plan = weekPlan(ctx, { weekStart, availability: { ...availability, target: defaultWeeklyTarget(horse.workload) } });
  const first = plan.status === "ok" ? (plan.days.find((d): d is Extract<WeekPlanDay, { kind: "session" }> => d.kind === "session") ?? null) : null;
  return { plan, first, weekStart };
}
