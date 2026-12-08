import { useSyncExternalStore } from "react";
import { weekKey, type WeekNeed } from "@/today/weekNeeds";
import { latchedFor } from "@/today/weekNeedsState";
import { getWeekNeedsState } from "@/today/weekNeedsStore";
import type { SaveKind } from "@/today/saveReward";

/**
 * File (d'un élément) des récompenses après saisie (cf. today/saveReward.ts,
 * SaveRewardHost). Appelé juste après l'enregistrement, AVANT que la carte de
 * la semaine ne verrouille le besoin rempli : on fige ici les besoins déjà
 * remplis, pour dire ensuite lequel la saisie vient de remplir.
 */
export type PendingSave = { id: number; kind: SaveKind; horseId: string; latched: ReadonlySet<WeekNeed>; at: Date };
/** Nouveau badge (MilestoneWatcher) : même carte, le cheval fier (1.4.0). */
export type PendingBadge = {
  id: number;
  kind: "badge";
  horseId: string;
  title: string;
  next: string | null;
  /** Flot de la saison gagné (palier 1 à 3) : grande carte, à partager. */
  flot?: { tier: number; ribbons: number };
  at: Date;
};
export type PendingReward = PendingSave | PendingBadge;

let pending: PendingReward | null = null;
let seq = 0;
const listeners = new Set<() => void>();

export function celebrateSave(kind: SaveKind, horseId: string | null | undefined): void {
  if (!horseId) return;
  const at = new Date();
  pending = { id: ++seq, kind, horseId, latched: latchedFor(getWeekNeedsState(), horseId, weekKey(at)), at };
  listeners.forEach((l) => l());
}

export function celebrateBadge(badge: { horseId: string; title: string; next: string | null; flot?: { tier: number; ribbons: number } }): void {
  pending = { id: ++seq, kind: "badge", ...badge, at: new Date() };
  listeners.forEach((l) => l());
}

export function clearPendingReward(id: number): void {
  if (pending?.id !== id) return;
  pending = null;
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const get = () => pending;

/** Lecture immédiate (hors rendu) : une récompense est-elle à l'écran ? */
export function getPendingReward(): PendingReward | null {
  return pending;
}

export function usePendingReward(): PendingReward | null {
  return useSyncExternalStore(subscribe, get, get);
}
