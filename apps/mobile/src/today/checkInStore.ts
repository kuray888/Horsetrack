import { useSyncExternalStore } from "react";
import { readJson, writeJson } from "@/lib/localStore";
import { withCheckIn, type CheckInMap, type CheckInState } from "@/today/checkIn";
import { withDiscomfort, type DiscomfortMap, type DiscomfortZone } from "@/today/discomfort";

/** Réponses à « Comment va … aujourd'hui ? », sur l'appareil seulement
 * (cf. today/checkIn.ts) : une par cheval, la plus récente. */
const KEY = "daily_checkin_v1";
const DISCOMFORT_KEY = "discomfort_v1";
let state: CheckInMap = {};
let discomfort: DiscomfortMap = {};
/** Instantané stable pour useSyncExternalStore (nouvel objet à chaque écriture). */
let snapshot = { checkIns: state, discomfort };
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function load() {
  loading ??= Promise.all([readJson<CheckInMap>(KEY, {}), readJson<DiscomfortMap>(DISCOMFORT_KEY, {})]).then(([v, d]) => {
    state = { ...(v && typeof v === "object" ? v : {}), ...state };
    discomfort = { ...(d && typeof d === "object" ? d : {}), ...discomfort };
    snapshot = { checkIns: state, discomfort };
    emit();
  });
  return loading;
}

function subscribe(l: () => void) {
  listeners.add(l);
  void load();
  return () => listeners.delete(l);
}
const get = () => snapshot;

export function useCheckIns(): CheckInMap {
  return useSyncExternalStore(subscribe, get, get).checkIns;
}

export function useDiscomforts(): DiscomfortMap {
  return useSyncExternalStore(subscribe, get, get).discomfort;
}

/** « Où ? » (zone) ou « C'est passé » (null). */
export function saveDiscomfort(horseId: string, zone: DiscomfortZone | null, now: Date = new Date()) {
  discomfort = withDiscomfort(discomfort, horseId, zone, now);
  snapshot = { checkIns: state, discomfort };
  emit();
  void load().then(() => writeJson(DISCOMFORT_KEY, discomfort));
}

export function saveCheckIn(horseId: string, value: CheckInState, now: Date = new Date()) {
  state = withCheckIn(state, horseId, value, now);
  snapshot = { checkIns: state, discomfort };
  emit();
  void load().then(() => writeJson(KEY, state));
}

/** Déconnexion : rien ne reste pour le compte suivant. */
export function clearCheckIns() {
  state = {};
  discomfort = {};
  snapshot = { checkIns: state, discomfort };
  emit();
  void writeJson(KEY, {});
  void writeJson(DISCOMFORT_KEY, {});
}
