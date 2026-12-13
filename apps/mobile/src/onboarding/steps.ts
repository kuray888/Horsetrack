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
  /** « Qu'est-ce que tu cherches avec … ? » (décision du 2026-12-11) : choisit son programme. */
  goal: number | null;
  /** Cheval blessé ou au repos : depuis quand, pour combien de temps (coach/workPause.ts). */
  pause: number | null;
  rhythm: number | null;
  /** Absent dans le parcours court (`short`) : les besoins restent vides, comme après « Passer ». */
  needs: number | null;
  firstAction: number;
};

/** `coach` : l'état du cheval, puis tes jours (seulement si le coach peut
 * préparer ses séances, `canPlan`) ; le rythme se déduit alors des jours
 * cochés, l'écran rythme disparaît (il pouvait contredire les jours). */
export function onboardingSteps({
  livingHorse,
  rhythm,
  coach,
  canPlan = true,
  short = false,
}: {
  livingHorse: boolean;
  rhythm: boolean;
  coach: boolean;
  canPlan?: boolean;
  /** Parcours court (test A/B `onboarding_short`) : ni robe ni besoins. */
  short?: boolean;
}): OnboardingSteps {
  let n = 2;
  const coat = livingHorse && !short ? ++n : null;
  const status = coach ? ++n : null;
  const schedule = coach && canPlan ? ++n : null;
  const goal = coach && canPlan ? ++n : null;
  const pause = coach && !canPlan ? ++n : null;
  const rhythmStep = rhythm && !coach ? ++n : null;
  const needs = short ? null : ++n;
  const firstAction = ++n;
  return { total: firstAction, coat, status, schedule, goal, pause, rhythm: rhythmStep, needs, firstAction };
}
