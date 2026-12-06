import { EMOJIS, type TargetType } from "@/community/model";

/**
 * « Bravo » (cheval vivant, 1.5.0) : la réaction « applaudir » du fil d'un cheval
 * partagé (applaudissements, table horse_reactions, rls.sql : toute l'équipe, lecture seule
 * comprise), mise à un toucher sur la séance ou le souvenir. Ce qu'on reçoit
 * s'affiche une fois sur la carte du cheval, comme les kudos de Strava.
 * Logique pure, testée (bravo.test.ts).
 */

/** La réaction « applaudir », la première de la liste fermée du fil. */
export const BRAVO_EMOJI = EMOJIS[0];
/** Bravos reçus montrés sur l'Accueil : ceux des 7 derniers jours. */
export const BRAVO_RECENT_DAYS = 7;

export type BravoRow = { id: string; userId: string; targetType: TargetType; targetId: string; createdAt: Date };

/** Ce que j'ai fait (séance créée, montée ou cochée par moi ; souvenir écrit
 * par moi). Une ligne sans auteur (antérieure aux équipes) est au
 * propriétaire du cheval. */
export function isMine(
  item: { createdByUserId?: string | null; riderUserId?: string | null; doneByUserId?: string | null },
  me: string,
  iOwnTheHorse: boolean
): boolean {
  if (item.riderUserId === me || item.doneByUserId === me) return true;
  if (item.createdByUserId == null) return iOwnTheHorse;
  return item.createdByUserId === me;
}

export type ReceivedBravo = { id: string; userId: string; targetType: TargetType; targetId: string; others: number };

/**
 * Le bravo reçu à montrer : le plus récent, pas encore vu, d'un autre que
 * moi, sur quelque chose que j'ai fait. `others` : combien d'autres
 * personnes ont aussi dit bravo à la même chose.
 */
export function pickReceivedBravo(input: {
  rows: BravoRow[];
  me: string;
  mineTargets: ReadonlySet<string>;
  seen: ReadonlySet<string>;
  now?: Date;
}): ReceivedBravo | null {
  const limit = (input.now ?? new Date()).getTime() - BRAVO_RECENT_DAYS * 86_400_000;
  const fromOthers = input.rows.filter(
    (r) => r.userId !== input.me && r.createdAt.getTime() >= limit && input.mineTargets.has(`${r.targetType}:${r.targetId}`)
  );
  const fresh = fromOthers.filter((r) => !input.seen.has(r.id)).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const top = fresh[0];
  if (!top) return null;
  const sameTarget = new Set(
    fromOthers.filter((r) => r.targetType === top.targetType && r.targetId === top.targetId && r.userId !== top.userId).map((r) => r.userId)
  );
  return { id: top.id, userId: top.userId, targetType: top.targetType, targetId: top.targetId, others: sameTarget.size };
}

/** Prénoms de ceux qui ont dit bravo (moi exclu), dans l'ordre. */
export function bravoNames(rows: { userId: string }[], me: string | null, nameOf: (userId: string) => string | null): string[] {
  const names: string[] = [];
  for (const r of rows) {
    if (r.userId === me) continue;
    const n = nameOf(r.userId);
    if (n && !names.includes(n)) names.push(n);
  }
  return names;
}
