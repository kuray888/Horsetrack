import { useSyncExternalStore } from "react";
import { readJson, writeJson } from "@/lib/localStore";
import { withPick, type QuickAddCounts } from "@/components/quickAddOrder";

/**
 * Choix faits dans le « + », sur l'appareil (cf. quickAddOrder.ts). L'ordre
 * affiché se lit sur l'instantané pris au chargement : il ne change qu'au
 * lancement suivant, jamais pendant qu'on s'en sert.
 */
const KEY = "quick_add_usage_v1";
let counts: QuickAddCounts = {};
let snapshot: QuickAddCounts = {};
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function load(): Promise<void> {
  if (!loading) {
    loading = readJson<QuickAddCounts>(KEY, {}).then((value) => {
      const stored = value && typeof value === "object" ? value : {};
      // Un choix fait pendant la lecture s'ajoute à ce qui était stocké.
      for (const [k, n] of Object.entries(counts)) stored[k] = (stored[k] ?? 0) + (n ?? 0);
      counts = stored;
      snapshot = stored;
      listeners.forEach((l) => l());
    });
  }
  return loading;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  void load();
  return () => listeners.delete(listener);
}

/** Usage figé pour ce lancement. */
export function useQuickAddUsage(): QuickAddCounts {
  return useSyncExternalStore(subscribe, () => snapshot);
}

/** À appeler au toucher d'une option (jamais pendant un rendu). */
export function recordQuickAddPick(option: string): void {
  counts = withPick(counts, option);
  void writeJson(KEY, counts);
}
