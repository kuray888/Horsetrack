import { useEffect, useState } from "react";
import { router } from "expo-router";
import { COAT_STEP_ENABLED } from "@/lib/features";
import { neoArt } from "@/horses/livingArt";
import { onboardingCoatArt } from "@/onboarding/coats";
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

/**
 * « Le mois de … » (1.4.0) : page 1 du paywall d'onboarding, après le compte
 * et avant les formules (paywall.tsx). Superwall mesure de meilleurs résultats
 * pour un paywall d'onboarding en plusieurs pages (la valeur, puis le prix) ;
 * ici la valeur, c'est le plan du cheval tiré des réponses, avec le cheval en
 * mascotte. Sortie gratuite visible, identique à celle de la page 2.
 */
export default function OnboardingPlanScreen() {
  const { horses, firstAction } = useOnboarding();
  const { skipToFree, skipLabel } = useFinishOnboarding();
  const guard = useAdvanceGuard();
  const [now] = useState(() => new Date());
  const [openedAt] = useState(() => Date.now());
  const primary = horses.find((h) => h.isPrimary) ?? horses[0];
  const drawing = COAT_STEP_ENABLED && primary?.coat ? (neoArt("rayonnant", onboardingCoatArt(primary.coat)) ?? neoArt("content", onboardingCoatArt(primary.coat))) : null;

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

  useEffect(() => {
    preloadPaywallOffer();
    track("onboarding_step_viewed", {
      step: "plan",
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

  return (
    <PlanView
      horseName={primary?.name ?? null}
      photoUrl={primary?.photoUrl ?? null}
      drawing={drawing}
      plan={plan}
      now={now}
      onNext={next}
      onSkip={skip}
      skipLabel={skipLabel}
    />
  );
}
