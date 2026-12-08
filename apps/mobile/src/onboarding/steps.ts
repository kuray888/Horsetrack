/**
 * Numéros des étapes affichant la barre de progression (welcome, résultat,
 * compte et paywall exclus) : discipline (1), nom du cheval (2), puis la robe
 * (COAT_STEP_ENABLED), l'état du cheval et tes jours (coach de la semaine,
 * WEEK_COACH_ENABLED, 1.4.0), le rythme de la semaine (test A/B
 * `onboarding_rhythm`, 1.4.0), les besoins et la première action. Pur, testé.
 */
export type OnboardingSteps = {
  total: number;
  coat: number | null;
  status: number | null;
  schedule: number | null;
  rhythm: number | null;
  needs: number;
  firstAction: number;
};

export function onboardingSteps({ livingHorse, rhythm, coach }: { livingHorse: boolean; rhythm: boolean; coach: boolean }): OnboardingSteps {
  let n = 2;
  const coat = livingHorse ? ++n : null;
  const status = coach ? ++n : null;
  const schedule = coach ? ++n : null;
  const rhythmStep = rhythm ? ++n : null;
  const needs = ++n;
  const firstAction = ++n;
  return { total: firstAction, coat, status, schedule, rhythm: rhythmStep, needs, firstAction };
}
