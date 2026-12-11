/**
 * Barre « séance en cours » (ActiveSessionBar), montée une fois à la racine :
 * une séance guidée ou une séance en direct continue quand on quitte son
 * écran, la barre la garde visible sur les pages à onglets, au-dessus de la
 * barre d'onglets, et y ramène d'un toucher. Pas sur les autres pages : elle
 * y cacherait leurs boutons du bas. Pur, testé.
 */
export type ActiveKind = "guided" | "ride";
/** Place réservée en bas des pages quand la barre est là (hauteur + marge). */
export const ACTIVE_BAR_SPACE = 76;

export function activeSessionBar(input: {
  segments: readonly string[];
  guided: { done: boolean } | null;
  ride: { ended: boolean } | null;
}): { kind: ActiveKind } | null {
  if (input.segments[0] !== "(tabs)") return null;
  // La séance guidée d'abord : c'est elle qu'on suit pas à pas.
  if (input.guided) return { kind: "guided" };
  if (input.ride) return { kind: "ride" };
  return null;
}
