import { useSyncExternalStore } from "react";
import { readJson, writeJson } from "@/lib/localStore";
import { withCheckIn, type CheckInMap, type CheckInState } from "@/today/checkIn";

/** Réponses à « Comment va … aujourd'hui ? », sur l'appareil seulement
 * (cf. today/checkIn.ts) : une par cheval, la plus récente. */
const KEY = "daily_checkin_v1";
let state: CheckInMap = {};
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function load() {
  loading ??= readJson<CheckInMap>(KEY, {}).then((v) => {
    state = { ...(v && typeof v === "object" ? v : {}), ...state };
    emit();
  });
  return loading;
}

function subscribe(l: () => void) {
  listeners.add(l);
  void load();
  return () => listeners.delete(l);
}
const get = () => state;

export function useCheckIns(): CheckInMap {
  return useSyncExternalStore(subscribe, get, get);
}

export function saveCheckIn(horseId: string, value: CheckInState, now: Date = new Date()) {
  state = withCheckIn(state, horseId, value, now);
  emit();
  void load().then(() => writeJson(KEY, state));
}

/** Déconnexion : rien ne reste pour le compte suivant. */
export function clearCheckIns() {
  state = {};
  emit();
  void writeJson(KEY, {});
}
