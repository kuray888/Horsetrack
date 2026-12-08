import { COAT_STEP_ENABLED, WEEK_COACH_ENABLED } from "@/lib/features";
import { variant } from "@/lib/experiments";
import { onboardingSteps } from "@/onboarding/steps";

/** Étapes du parcours de cet appareil (cf. onboarding/steps.ts). */
export function useOnboardingSteps() {
  const rhythm = variant("onboarding_rhythm") === "rhythm";
  return { ...onboardingSteps({ livingHorse: COAT_STEP_ENABLED, rhythm, coach: WEEK_COACH_ENABLED }), withRhythm: rhythm };
}
