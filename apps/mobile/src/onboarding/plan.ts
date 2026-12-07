/**
 * « Le mois de … » (1.5.0) : page 1 du paywall d'onboarding, juste avant les
 * formules. Les 4 prochaines semaines du cheval, construites UNIQUEMENT avec
 * les réponses de l'onboarding : l'objectif « Bouger » (rythme choisi, cf.
 * today/weekNeeds.ts) et le premier soin ou la première séance notés. Rien
 * n'est inventé : sans rythme, l'objectif par défaut est dit comme tel ; une
 * première action plus lointaine est citée à part. Logique pure, testée.
 */
import { weekStart } from "@/lib/progress";
import { ROSETTE_TIERS, seasonOf } from "@/progress/seasonRosette";
import { defaultWeeklyTarget } from "@/today/weekNeeds";
import type { HorseWorkload } from "./store";

export const PLAN_WEEKS = 4;

export type PlanAction = { kind: "care" | "session"; date: Date };
export type PlanWeek<A extends PlanAction = PlanAction> = { start: Date; action: A | null };
export type OnboardingPlan<A extends PlanAction = PlanAction> = {
  weeks: PlanWeek<A>[];
  /** Jours actifs visés chaque semaine (objectif « Bouger »). */
  moveTarget: number;
  /** false : rythme passé ou non demandé, objectif par défaut. */
  targetFromRhythm: boolean;
  /** Première action au-delà des 4 semaines. */
  laterAction: A | null;
  /** 4 semaines actives d'affilée suffisent à la rosette de bronze — vrai
   * seulement si les 4 lundis tombent dans la saison en cours (une semaine
   * appartient à la saison de son lundi, cf. seasonRosette). */
  bronzeReachable: boolean;
};

export function onboardingPlan<A extends PlanAction>({
  workload,
  action,
  now,
}: {
  workload: HorseWorkload | null | undefined;
  action: A | null;
  now: Date;
}): OnboardingPlan<A> {
  const first = weekStart(now);
  const weeks: PlanWeek<A>[] = Array.from({ length: PLAN_WEEKS }, (_, i) => {
    const start = new Date(first.getFullYear(), first.getMonth(), first.getDate() + 7 * i);
    return { start, action: null };
  });
  let laterAction: A | null = null;
  if (action) {
    const key = weekStart(action.date).getTime();
    const week = weeks.find((w) => w.start.getTime() === key);
    if (week) week.action = action;
    else if (key > first.getTime()) laterAction = action;
  }
  const season = seasonOf(now);
  const bronzeReachable =
    PLAN_WEEKS >= ROSETTE_TIERS[0] && weeks.every((w) => w.start >= season.start && w.start < season.end);
  return {
    weeks,
    moveTarget: defaultWeeklyTarget(workload),
    targetFromRhythm: !!workload,
    laterAction,
    bronzeReachable,
  };
}
