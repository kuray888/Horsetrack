const DAY_MS = 24 * 60 * 60 * 1000;

/** Jours de l'essai où une relance d'activation peut partir (J+1, J+3, J+5). */
export const NUDGE_DAYS = [1, 3, 5] as const;
export type NudgeDay = (typeof NUDGE_DAYS)[number];

/** Le jour J+n à 18 h, ou null s'il est déjà passé ou si l'essai se termine
 * avant (jamais une relance d'activation après la fin de l'essai). */
export function nudgeDateAt(firstSeenAt: Date, day: NudgeDay, now: Date, trialEndsAt?: Date): Date | null {
  const at = new Date(firstSeenAt.getTime() + day * DAY_MS);
  at.setHours(18, 0, 0, 0);
  if (at.getTime() <= now.getTime()) return null;
  if (trialEndsAt && at.getTime() >= trialEndsAt.getTime()) return null;
  return at;
}
