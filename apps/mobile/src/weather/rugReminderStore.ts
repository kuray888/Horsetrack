import { useSyncExternalStore } from "react";
import { readJson, writeJson } from "@/lib/localStore";

/** « Rappels de couverture » (Profil > Réglages), éteints par défaut : une
 * notification que personne n'a demandée serait une relance de plus. */
const KEY = "rug_reminders_enabled_v1";
let enabled = false;
/** Changé avant la fin de la lecture : la valeur choisie gagne. */
let touched = false;
let loaded: Promise<void> | null = null;
const listeners = new Set<() => void>();

function load() {
  loaded ??= readJson<boolean>(KEY, false).then((v) => {
    if (!touched) enabled = v === true;
    listeners.forEach((l) => l());
  });
  return loaded;
}

export function useRugRemindersEnabled(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      void load();
      return () => listeners.delete(l);
    },
    () => enabled,
    () => enabled
  );
}

export function setRugRemindersEnabled(next: boolean) {
  enabled = next;
  touched = true;
  listeners.forEach((l) => l());
  void load().then(() => writeJson(KEY, next));
}
