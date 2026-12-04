import { useSyncExternalStore } from "react";
import { readJson, writeJson } from "@/lib/localStore";
import { EMPTY_WEEK_NEEDS_STATE, latchNeeds, setTarget, type WeekNeedsState } from "@/today/weekNeedsState";
import type { WeekNeed } from "@/today/weekNeeds";

/** « La semaine de {cheval} » : objectif et verrous, sur l'appareil (cf.
 * today/weekNeedsState.ts). Même modèle que horses/gestureStore.ts. */

const KEY = "week_needs_v1";
let state: WeekNeedsState = EMPTY_WEEK_NEEDS_STATE;
let loaded = false;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function load(): Promise<void> {
  if (!loading) {
    loading = readJson<WeekNeedsState>(KEY, EMPTY_WEEK_NEEDS_STATE).then((value) => {
      const stored = value && typeof value === "object" ? value : EMPTY_WEEK_NEEDS_STATE;
      // Ce qui a été verrouillé pendant la lecture n'est pas écrasé.
      state = {
        targets: { ...(stored.targets ?? {}), ...state.targets },
        weeks: { ...(stored.weeks ?? {}), ...state.weeks },
      };
      loaded = true;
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

const get = () => state;
const getLoaded = () => loaded;

/** Lecture immédiate (hors rendu), pour figer l'état avant une saisie. */
export function getWeekNeedsState(): WeekNeedsState {
  return state;
}

export function useWeekNeedsState(): WeekNeedsState {
  return useSyncExternalStore(subscribe, get, get);
}

/** Vrai une fois l'état lu : avant, ne rien verrouiller ni afficher. */
export function useWeekNeedsLoaded(): boolean {
  return useSyncExternalStore(subscribe, getLoaded, getLoaded);
}

function save(next: WeekNeedsState) {
  if (next === state) return;
  state = next;
  emit();
  void load().then(() => writeJson(KEY, state));
}

export function latchWeekNeeds(horseId: string, weekKey: string, needs: readonly WeekNeed[], target: number) {
  save(latchNeeds(state, horseId, weekKey, needs, target));
}

export function setWeeklyTarget(horseId: string, target: number) {
  save(setTarget(state, horseId, target));
}

/** Changement de compte : rien ne suit. */
export async function clearWeekNeeds(): Promise<void> {
  state = EMPTY_WEEK_NEEDS_STATE;
  emit();
  await writeJson(KEY, EMPTY_WEEK_NEEDS_STATE);
}
