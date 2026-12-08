/**
 * Quand le cavalier peut monter (jours, durée), par cheval — sert au plan de
 * la semaine (coach/weekPlan.ts). Sur l'appareil, comme l'objectif de la
 * semaine. Logique pure, testée (availability.test.ts) ; magasin dans
 * availabilityStore.ts.
 */

export type Availability = { weekdays: number[]; minutes: number };
export type AvailabilityState = Record<string, Availability>;

export const DEFAULT_AVAILABILITY: Availability = { weekdays: [1, 2, 3, 4, 5, 6, 7], minutes: 45 };
export const MINUTES_CHOICES = [30, 45, 60, 90] as const;

export function availabilityFor(state: AvailabilityState, horseId: string): Availability {
  return state[horseId] ?? DEFAULT_AVAILABILITY;
}

export function withAvailability(state: AvailabilityState, horseId: string, a: Availability): AvailabilityState {
  const weekdays = [...new Set(a.weekdays.filter((d) => d >= 1 && d <= 7))].sort((x, y) => x - y);
  return {
    ...state,
    [horseId]: { weekdays: weekdays.length ? weekdays : [6], minutes: Math.max(15, Math.min(120, Math.round(a.minutes))) },
  };
}

/**
 * Séance offerte à un compte gratuit (décision du 2026-12-08) : UNE, la
 * première préparée, visible en détail toute la semaine où elle a été
 * offerte. `usedWeek` : clé de cette semaine-là, null si jamais offerte.
 */
export function freeOfferAvailable(usedWeek: string | null, currentWeek: string): boolean {
  return usedWeek === null || usedWeek === currentWeek;
}

/** Disponibilités saisies pendant l'onboarding, avant que le cheval ait son
 * identifiant : recopiées sur le cheval créé à la fin (useFinishOnboarding). */
export const ONBOARDING_AVAILABILITY_KEY = "onboarding";
