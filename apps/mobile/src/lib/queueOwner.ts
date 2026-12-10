/**
 * La file d'écritures en attente (lib/syncQueue.ts) ne se rejoue que pour le
 * compte à qui appartiennent les données de l'appareil. Déconnecté, ou pendant
 * qu'un autre compte se connecte (Face ID, Apple…), la clé anonyme ou l'identité
 * du nouveau compte enverraient les saisies du précédent : la RLS les refuse
 * (42501) et la file les retire pour de bon. Pur, testé.
 */
export function mayReplayQueue(sessionUserId: string | null | undefined, localDataOwner: string | null): boolean {
  return !!sessionUserId && localDataOwner === sessionUserId;
}
