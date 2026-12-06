/**
 * Écurie locale après qu'une personne a quitté un cheval qui lui était
 * partagé. Ne touche qu'aux chevaux PARTAGÉS : un cheval possédé se supprime
 * par removeHorse() (avec son historique), jamais ici. Renvoie null quand
 * il n'y a rien à retirer.
 */
type HorseLike = { id: string; isPrimary: boolean; sharedRole: string | null };

export function horsesAfterLeaving<T extends HorseLike>(
  horses: T[],
  horseId: string,
  selectedId: string | null
): { horses: T[]; selectedId: string | null } | null {
  const target = horses.find((h) => h.id === horseId);
  if (!target || !target.sharedRole) return null;
  const next = horses.filter((h) => h.id !== horseId);
  if (selectedId !== horseId) return { horses: next, selectedId };
  const fallback =
    next.find((h) => h.isPrimary) ?? next.find((h) => !h.sharedRole) ?? next[0] ?? null;
  return { horses: next, selectedId: fallback?.id ?? null };
}
