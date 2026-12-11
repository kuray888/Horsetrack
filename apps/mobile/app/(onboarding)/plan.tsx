import { useEffect, useMemo, useState } from "react";
import { router } from "expo-router";
import { useOnboarding } from "@/onboarding/store";
import { useAdvanceGuard } from "@/onboarding/useAdvanceGuard";
import { useFinishOnboarding } from "@/onboarding/useFinishOnboarding";
import { firstActionDate } from "@/onboarding/firstAction";
import { onboardingPlan } from "@/onboarding/plan";
import { PlanView, type PlanViewAction } from "@/onboarding/PlanView";
import { APPT_META } from "@/agenda/meta";
import { ACTIVITY_META } from "@/agenda/store";
import { preloadPaywallOffer } from "@/subscription/paywall";
import { track } from "@/lib/analytics";
import { WEEK_COACH_ENABLED } from "@/lib/features";
import { firstWeekChecks, onboardingCoachContext, onboardingFirstWeek } from "@/onboarding/firstWeek";
import { statusOf } from "@/onboarding/horseStatus";
import { FirstWeekView } from "@/onboarding/FirstWeekView";
import { ONBOARDING_AVAILABILITY_KEY, availabilityFor } from "@/coach/availability";
import { useCoachAvailabilityState } from "@/coach/availabilityStore";
import { setPlanKind } from "@/onboarding/planKind";
import { useProgramGoal } from "@/coach/programGoalStore";
import { goalProgram, goalProgramTitle } from "@/coach/programGoal";
import { possibleFocuses } from "@/coach/program";

/**
 * « Le mois de … » (1.4.0) : page 1 du paywall d'onboarding, après le compte
 * et avant les formules (paywall.tsx). Superwall mesure de meilleurs résultats
 * pour un paywall d'onboarding en plusieurs pages (la valeur, puis le prix) ;
 * ici la valeur, c'est le plan du cheval tiré des réponses, avec le cheval en
 * mascotte. Sortie gratuite visible, identique à celle de la page 2.
 */
export default function OnboardingPlanScreen() {
  const { horses, firstAction, rider } = useOnboarding();
  const { availability } = useCoachAvailabilityState();
  const { skipToFree, skipLabel } = useFinishOnboarding();
  const guard = useAdvanceGuard();
  const [now] = useState(() => new Date());
  const [openedAt] = useState(() => Date.now());
  const primary = horses.find((h) => h.isPrimary) ?? horses[0];

  const actionDate = firstAction ? firstActionDate(firstAction) : null;
  const action: PlanViewAction | null =
    firstAction && actionDate
      ? firstAction.kind === "care"
        ? {
            kind: "care",
            date: actionDate,
            label: APPT_META[firstAction.careType].label,
            icon: APPT_META[firstAction.careType].icon.name as PlanViewAction["icon"],
            reminder: firstAction.reminder,
          }
        : { kind: "session", date: actionDate, label: ACTIVITY_META[firstAction.activity].label, icon: ACTIVITY_META[firstAction.activity].icon, reminder: false }
      : null;
  const plan = onboardingPlan({ workload: primary?.workload ?? null, action, now });

  // Coach de la semaine (1.4.0) : « Sa première semaine » quand le cheval
  // peut travailler ; sinon « Le mois de … » comme avant.
  const firstWeek = useMemo(
    () =>
      WEEK_COACH_ENABLED && primary
        ? onboardingFirstWeek({ horse: primary, rider, firstAction, availability: availabilityFor(availability, ONBOARDING_AVAILABILITY_KEY), now })
        : null,
    [primary, rider, firstAction, availability, now]
  );
  // Le programme que son objectif a choisi (horse-goal.tsx), annoncé par son nom.
  const goal = useProgramGoal(ONBOARDING_AVAILABILITY_KEY);
  const nextProgram = useMemo(() => {
    if (!goal || !primary) return null;
    const possible = possibleFocuses(onboardingCoachContext({ horse: primary, rider, firstAction, now }));
    const p = goalProgram(goal, { discipline: primary.discipline ?? rider.mainDiscipline, reopening: statusOf(primary) === "reopening", possible });
    return { title: goalProgramTitle(p), competition: p.kind === "competition" };
  }, [goal, primary, rider, firstAction, now]);
  const showWeek = !!firstWeek && firstWeek.plan.status === "ok" && !!firstWeek.first;

  useEffect(() => {
    setPlanKind(showWeek ? "first_week" : "month");
    preloadPaywallOffer();
    track("onboarding_step_viewed", {
      step: "plan",
      plan_kind: showWeek ? "first_week" : "month",
      move_target: plan.moveTarget,
      target_from_rhythm: plan.targetFromRhythm,
      first_action: firstAction?.kind ?? "none",
      bronze: plan.bronzeReachable,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function next() {
    if (!guard.tryAdvance()) return;
    router.push("/(onboarding)/paywall");
  }

  function skip() {
    if (!guard.tryAdvance()) return;
    track("free_tier_chosen", { placement: "onboarding", page: "plan", seconds_on_screen: Math.round((Date.now() - openedAt) / 1000) });
    // Échec (réseau) : le bouton se rouvre, la sortie gratuite reste utilisable.
    skipToFree().catch(() => guard.reset());
  }

  if (showWeek && firstWeek && firstWeek.plan.status === "ok" && firstWeek.first) {
    return (
      <FirstWeekView
        horseName={primary?.name ?? ""}
        photoUrl={primary?.photoUrl ?? null}
        coat={primary?.coat ?? null}
        plan={firstWeek.plan}
        first={firstWeek.first}
        nextProgram={nextProgram}
        checks={(() => {
          const a = availabilityFor(availability, ONBOARDING_AVAILABILITY_KEY);
          return firstWeekChecks({ plan: firstWeek.plan, weekdays: a.weekdays, minutes: a.minutes, reopening: !!primary && statusOf(primary) === "reopening" });
        })()}
        onNext={next}
        onSkip={skip}
        skipLabel={skipLabel}
      />
    );
  }

  return (
    <PlanView
      horseName={primary?.name ?? null}
      photoUrl={primary?.photoUrl ?? null}
      coat={primary?.coat ?? null}
      plan={plan}
      now={now}
      onNext={next}
      onSkip={skip}
      skipLabel={skipLabel}
    />
  );
}
