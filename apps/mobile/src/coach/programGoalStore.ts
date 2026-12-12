import { useSyncExternalStore } from "react";
import { readJson, writeJson } from "@/lib/localStore";
import type { ProgramGoal } from "@/coach/programGoal";

/** L'objectif choisi à l'onboarding, par cheval (clé « onboarding » avant que
 * le cheval ait son identifiant, recopiée à la fin comme les jours de selle).
 * Sur l'appareil, comme les disponibilités du coach. */
const KEY = "program_goal_v1";
let state: Record<string, ProgramGoal> = {};
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function load(): Promise<void> {
  if (!loading) {
    loading = readJson<Record<string, ProgramGoal>>(KEY, {}).then((v) => {
      state = { ...(v && typeof v === "object" ? v : {}), ...state };
      emit();
    });
  }
  return loading;
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  void load();
  return () => listeners.delete(l);
};

export function useProgramGoal(horseId: string | null): ProgramGoal | null {
  return useSyncExternalStore(subscribe, () => (horseId ? (state[horseId] ?? null) : null), () => null);
}

export function getProgramGoal(horseId: string): ProgramGoal | null {
  return state[horseId] ?? null;
}

/** Déconnexion, suppression du compte, changement de compte : l'objectif
 * choisi à l'onboarding ne doit pas passer au compte suivant. */
export function clearProgramGoals() {
  state = {};
  emit();
  void writeJson(KEY, {});
}

export function setProgramGoal(horseId: string, goal: ProgramGoal | null) {
  const next = { ...state };
  if (goal) next[horseId] = goal;
  else delete next[horseId];
  state = next;
  emit();
  void load().then(() => writeJson(KEY, state));
}
