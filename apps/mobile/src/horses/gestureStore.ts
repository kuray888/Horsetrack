import { useSyncExternalStore } from "react";
import { readJson, writeJson } from "@/lib/localStore";
import { addGesture, type GestureKind, type GestureLog } from "@/horses/gestures";

/** Gestes du jour, sur l'appareil (cf. horses/gestures.ts). */

const KEY = "living_horse_gestures_v1";
let log: GestureLog = {};
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function load(): Promise<void> {
  if (!loading) {
    loading = readJson<GestureLog>(KEY, {}).then((value) => {
      // Un geste fait pendant la lecture n'est pas écrasé.
      log = { ...value, ...log };
      emit();
    });
  }
  return loading;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  void load();
  return () => listeners.delete(listener);
}

const get = () => log;

export function useGestureLog(): GestureLog {
  return useSyncExternalStore(subscribe, get, get);
}

/** Vrai si le geste est nouveau (le premier de la journée pour ce cheval). */
export function recordGesture(horseId: string, kind: GestureKind): boolean {
  const next = addGesture(log, horseId, kind);
  if (next === log) return false;
  log = next;
  emit();
  void load().then(() => writeJson(KEY, log));
  return true;
}

/** Changement de compte : les gestes ne suivent pas. */
export async function clearGestures(): Promise<void> {
  log = {};
  emit();
  await writeJson(KEY, {});
}
