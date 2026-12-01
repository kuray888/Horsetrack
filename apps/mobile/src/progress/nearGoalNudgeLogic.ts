/**
 * Notification « presque au palier » (1.4.0, test A/B `near_goal_nudge`) —
 * logique pure, testée. Positive, jamais une menace : elle dit ce qui est à
 * portée (« Floy est à un jour du palier argent »), jamais ce qui se perd.
 *
 * Règles (tableau des relances de CLAUDE.md) :
 * - une par semaine au plus, à 18 h le lendemain, reprogrammée à chaque
 *   ouverture (elle ne part que si on ne revient pas d'ici là) ;
 * - seulement si les notifications sont déjà autorisées (vérifié à l'appel) ;
 * - jamais un dimanche (bilan de la semaine à 19 h ce jour-là) ;
 * - le palier du défi doit encore être atteignable dans le mois.
 */
export const NEAR_GOAL_MIN_GAP_DAYS = 7;
export const NEAR_GOAL_HOUR = 18;

export type NearGoalInput = {
  horseName: string;
  /** Défi du mois : jours qu'il reste pour le palier suivant, nom du palier,
   * jours restants dans le mois (aujourd'hui compris), tous paliers atteints. */
  challenge: { remaining: number; tierName: string; daysLeft: number; done: boolean } | null;
  /** Prochain badge : titre et ce qu'il reste. */
  badge: { title: string; remaining: number } | null;
  now: Date;
  /** Dernière notification de ce type réellement partie. */
  lastSentAt: Date | null;
};

export type NearGoalKind = "challenge" | "badge";

export function nearGoalNudge(input: NearGoalInput): { kind: NearGoalKind; at: Date; vars: Record<string, string | number> } | null {
  const { now, lastSentAt } = input;
  if (lastSentAt && now.getTime() - lastSentAt.getTime() < NEAR_GOAL_MIN_GAP_DAYS * 86_400_000) return null;
  const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, NEAR_GOAL_HOUR, 0, 0);
  if (at.getDay() === 0) return null;
  const c = input.challenge;
  // Encore faisable : il reste au moins autant de jours (à partir de demain) que de jours à faire.
  if (c && !c.done && c.remaining >= 1 && c.remaining <= 2 && c.daysLeft - 1 >= c.remaining && at.getMonth() === now.getMonth()) {
    return { kind: "challenge", at, vars: { name: input.horseName, n: c.remaining, tier: c.tierName } };
  }
  if (input.badge && input.badge.remaining === 1) {
    return { kind: "badge", at, vars: { name: input.horseName, title: input.badge.title } };
  }
  return null;
}
