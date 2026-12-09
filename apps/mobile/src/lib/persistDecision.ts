/**
 * Quand réécrire un store sur le disque (1.4.0). L'état qu'on vient de lire
 * est déjà sur le disque : le réécrire au démarrage coûtait une écriture par
 * store (séances, rendez-vous, documents, journal, dépenses, poids) en
 * pleine ouverture de l'app. On n'écrit qu'aux vrais changements. Pur, testé.
 */
export type PersistState<T> = { primed: boolean; last: T | undefined };

export function persistDecision<T>(state: PersistState<T>, value: T): { write: boolean; next: PersistState<T> } {
  if (!state.primed) return { write: false, next: { primed: true, last: value } };
  if (state.last === value) return { write: false, next: state };
  return { write: true, next: { primed: true, last: value } };
}
