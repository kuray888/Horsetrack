import { useSyncExternalStore } from "react";
import { readJson, writeJson } from "@/lib/localStore";
import { withCheckIn, type CheckInMap, type CheckInState } from "@/today/checkIn";
import { withDiscomfort, type DiscomfortMap, type DiscomfortZone } from "@/today/discomfort";
import type { PauseLength, PauseReason } from "@/coach/workPause";

/** Réponses à « Comment va … aujourd'hui ? », sur l'appareil seulement
 * (cf. today/checkIn.ts) : une par cheval, la plus récente. */
const KEY = "daily_checkin_v1";
const DISCOMFORT_KEY = "discomfort_v1";
/** « Mon cheval s'arrête » (coach/workPause.ts) : la raison et les dates de
 * l'arrêt, puis la fin de la reprise. Le fait qu'il s'arrête, lui, est
 * synchronisé (blessure en cours ou « au repos » sur le cheval). */
const PAUSE_KEY = "work_pause_v1";
export type PauseRecord = { reason: PauseReason; since: string; length: PauseLength; vetSeen: boolean | null; repriseUntil: string | null; /** Début de la reprise (1.4.0) : la bonne semaine du programme. */ repriseFrom?: string | null };
export type PauseMap = Record<string, PauseRecord>;
let pauses: PauseMap = {};
let state: CheckInMap = {};
let discomfort: DiscomfortMap = {};
/** Instantané stable pour useSyncExternalStore (nouvel objet à chaque écriture). */
let snapshot = { checkIns: state, discomfort, pauses };
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function load() {
  loading ??= Promise.all([readJson<CheckInMap>(KEY, {}), readJson<DiscomfortMap>(DISCOMFORT_KEY, {}), readJson<PauseMap>(PAUSE_KEY, {})]).then(([v, d, p]) => {
    state = { ...(v && typeof v === "object" ? v : {}), ...state };
    discomfort = { ...(d && typeof d === "object" ? d : {}), ...discomfort };
    pauses = { ...(p && typeof p === "object" ? p : {}), ...pauses };
    snapshot = { checkIns: state, discomfort, pauses };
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

export function useWorkPauses(): PauseMap {
  return useSyncExternalStore(subscribe, get, get).pauses;
}

export function getWorkPauses(): PauseMap {
  return pauses;
}

/** Arrêt noté, reprise commencée (`repriseUntil`), ou fini (null). */
export function saveWorkPause(horseId: string, record: PauseRecord | null) {
  const next = { ...pauses };
  if (record) next[horseId] = record;
  else delete next[horseId];
  pauses = next;
  snapshot = { checkIns: state, discomfort, pauses };
  emit();
  void load().then(() => writeJson(PAUSE_KEY, pauses));
}

/** « Où ? » (zone) ou « C'est passé » (null). */
export function saveDiscomfort(horseId: string, zone: DiscomfortZone | null, now: Date = new Date()) {
  discomfort = withDiscomfort(discomfort, horseId, zone, now);
  snapshot = { checkIns: state, discomfort, pauses };
  emit();
  void load().then(() => writeJson(DISCOMFORT_KEY, discomfort));
}

export function saveCheckIn(horseId: string, value: CheckInState, now: Date = new Date()) {
  state = withCheckIn(state, horseId, value, now);
  snapshot = { checkIns: state, discomfort, pauses };
  emit();
  void load().then(() => writeJson(KEY, state));
}

/** Déconnexion : rien ne reste pour le compte suivant. */
export function clearCheckIns() {
  state = {};
  discomfort = {};
  pauses = {};
  snapshot = { checkIns: state, discomfort, pauses };
  emit();
  void writeJson(PAUSE_KEY, {});
  void writeJson(KEY, {});
  void writeJson(DISCOMFORT_KEY, {});
}
