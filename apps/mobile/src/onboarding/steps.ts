/**
 * Numéros des étapes affichant la barre de progression (welcome, résultat,
 * compte et paywall exclus) : discipline (1), nom du cheval (2), puis la robe
 * (COAT_STEP_ENABLED, 1.4.0), le rythme de la semaine (test A/B
 * `onboarding_rhythm`, 1.4.0), les besoins et la première action. Pur, testé.
 */
export type OnboardingSteps = { total: number; coat: number | null; rhythm: number | null; needs: number; firstAction: number };

export function onboardingSteps({ livingHorse, rhythm }: { livingHorse: boolean; rhythm: boolean }): OnboardingSteps {
  let n = 2;
  const coat = livingHorse ? ++n : null;
  const rhythmStep = rhythm ? ++n : null;
  const needs = ++n;
  const firstAction = ++n;
  return { total: firstAction, coat, rhythm: rhythmStep, needs, firstAction };
}
