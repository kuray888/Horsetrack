/**
 * Notification « presque au palier » (1.4.0, test A/B `near_goal_nudge`) —
 * logique pure, testée. Positive, jamais une menace : elle dit ce qui est à
 * portée (« Floy est à une semaine de la rosette d'argent »), jamais ce qui
 * se perd. Depuis le 04/12, elle suit la rosette de la saison (le défi du
 * mois, qui faisait doublon avec elle, est retiré).
 *
 * Règles (tableau des relances de CLAUDE.md) :
 * - une par semaine au plus, à 18 h le lendemain, reprogrammée à chaque
 *   ouverture (elle ne part que si on ne revient pas d'ici là) ;
 * - seulement si les notifications sont déjà autorisées (vérifié à l'appel) ;
 * - jamais un dimanche (bilan de la semaine à 19 h ce jour-là) ;
 * - rosette : un seul ruban manque, la semaine de la notification n'en a pas
 *   encore, et la saison n'est pas finie.
 */
export const NEAR_GOAL_MIN_GAP_DAYS = 7;
export const NEAR_GOAL_HOUR = 18;

export type NearGoalInput = {
  horseName: string;
  /** Rosette de la saison : rubans qu'il manque pour le palier suivant, nom
   * du palier, semaine en cours déjà comptée, fin de la saison. */
  rosette: { remaining: number; tierName: string; weekCounted: boolean; seasonEnd: Date } | null;
  /** Prochain badge : titre et ce qu'il reste. */
  badge: { title: string; remaining: number } | null;
  now: Date;
  /** Dernière notification de ce type réellement partie. */
  lastSentAt: Date | null;
};

export type NearGoalKind = "rosette" | "badge";

export function nearGoalNudge(input: NearGoalInput): { kind: NearGoalKind; at: Date; vars: Record<string, string | number> } | null {
  const { now, lastSentAt } = input;
  if (lastSentAt && now.getTime() - lastSentAt.getTime() < NEAR_GOAL_MIN_GAP_DAYS * 86_400_000) return null;
  const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, NEAR_GOAL_HOUR, 0, 0);
  if (at.getDay() === 0) return null;
  const r = input.rosette;
  // Lundi : nouvelle semaine, la précédente (déjà comptée ou non) ne compte plus.
  const weekStillOpen = !(r?.weekCounted && at.getDay() !== 1);
  if (r && r.remaining === 1 && weekStillOpen && at < r.seasonEnd) {
    return { kind: "rosette", at, vars: { name: input.horseName, tier: r.tierName } };
  }
  if (input.badge && input.badge.remaining === 1) {
    return { kind: "badge", at, vars: { name: input.horseName, title: input.badge.title } };
  }
  return null;
}
