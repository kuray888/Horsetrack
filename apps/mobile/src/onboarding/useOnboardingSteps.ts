import { COAT_STEP_ENABLED, WEEK_COACH_ENABLED } from "@/lib/features";
import { variant } from "@/lib/experiments";
import { onboardingSteps } from "@/onboarding/steps";
import { useOnboarding } from "@/onboarding/store";
import { coachCanPlan, statusOf } from "@/onboarding/horseStatus";

/** Étapes du parcours de cet appareil (cf. onboarding/steps.ts). Avec le
 * coach, l'écran rythme disparaît (le rythme vient des jours cochés) et
 * l'écran des jours aussi pour un cheval blessé ou au repos. */
export function useOnboardingSteps() {
  const { editingHorse } = useOnboarding();
  const rhythm = variant("onboarding_rhythm") === "rhythm";
  const canPlan = coachCanPlan(statusOf(editingHorse));
  return {
    ...onboardingSteps({ livingHorse: COAT_STEP_ENABLED, rhythm, coach: WEEK_COACH_ENABLED, canPlan }),
    withRhythm: rhythm && !WEEK_COACH_ENABLED,
  };
}
