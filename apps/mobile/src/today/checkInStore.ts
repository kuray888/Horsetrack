import { useSyncExternalStore } from "react";
import { readJson, writeJson } from "@/lib/localStore";
import { setFirstName } from "@/rider/firstNameStore";
import { withCheckIn, type CheckInMap, type CheckInState } from "@/today/checkIn";
import { withDiscomfort, type DiscomfortMap, type DiscomfortZone } from "@/today/discomfort";
import { withFeel, withHorseAfter, type FeelMap, type HorseAfter, type SessionFeel } from "@/today/sessionFeel";
import { withWorkOn, type WorkOnMap } from "@/today/workOn";
import type { Skill } from "@/coach/exerciseSkills";
import type { PauseRecord } from "@/coach/workPause";
export type { PauseRecord };

/** Réponses à « Comment va … aujourd'hui ? », sur l'appareil seulement
 * (cf. today/checkIn.ts) : une par cheval, la plus récente. */
const KEY = "daily_checkin_v1";
const DISCOMFORT_KEY = "discomfort_v1";
/** « Mon cheval s'arrête » (coach/workPause.ts) : la raison et les dates de
 * l'arrêt, puis la fin de la reprise. Le fait qu'il s'arrête, lui, est
 * synchronisé (blessure en cours ou « au repos » sur le cheval). */
const PAUSE_KEY = "work_pause_v1";
/** « Comment c'était ? » après une séance guidée (today/sessionFeel.ts). */
const FEEL_KEY = "session_feel_v1";
let feels: FeelMap = {};
/** « Ce qui a coincé ? » (today/workOn.ts). */
const WORK_ON_KEY = "work_on_v1";
let workOn: WorkOnMap = {};
export type PauseMap = Record<string, PauseRecord>;
let pauses: PauseMap = {};
let state: CheckInMap = {};
let discomfort: DiscomfortMap = {};
/** Instantané stable pour useSyncExternalStore (nouvel objet à chaque écriture). */
let snapshot = { checkIns: state, discomfort, pauses, feels, workOn };
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function load() {
  loading ??= Promise.all([readJson<CheckInMap>(KEY, {}), readJson<DiscomfortMap>(DISCOMFORT_KEY, {}), readJson<PauseMap>(PAUSE_KEY, {}), readJson<FeelMap>(FEEL_KEY, {}), readJson<WorkOnMap>(WORK_ON_KEY, {})]).then(([v, d, p, f, w]) => {
    workOn = { ...(w && typeof w === "object" ? w : {}), ...workOn };
    feels = { ...(f && typeof f === "object" ? f : {}), ...feels };
    state = { ...(v && typeof v === "object" ? v : {}), ...state };
    discomfort = { ...(d && typeof d === "object" ? d : {}), ...discomfort };
    pauses = { ...(p && typeof p === "object" ? p : {}), ...pauses };
    snapshot = { checkIns: state, discomfort, pauses, feels, workOn };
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

export function useSessionFeels(): FeelMap {
  return useSyncExternalStore(subscribe, get, get).feels;
}

export function saveSessionFeel(horseId: string, feel: SessionFeel, now: Date = new Date()) {
  feels = withFeel(feels, horseId, feel, now);
  snapshot = { checkIns: state, discomfort, pauses, feels, workOn };
  emit();
  void load().then(() => writeJson(FEEL_KEY, feels));
}

/** « Et {cheval}, après la séance ? » : gardé avec le ressenti du jour (sur l'appareil). */
export function saveHorseAfter(horseId: string, horseState: HorseAfter, now: Date = new Date()) {
  feels = withHorseAfter(feels, horseId, horseState, now);
  snapshot = { checkIns: state, discomfort, pauses, feels, workOn };
  emit();
  void load().then(() => writeJson(FEEL_KEY, feels));
}

export function useWorkOn(): WorkOnMap {
  return useSyncExternalStore(subscribe, get, get).workOn;
}

export function saveWorkOn(horseId: string, skill: Skill | null, now: Date = new Date()) {
  workOn = withWorkOn(workOn, horseId, skill, now);
  snapshot = { checkIns: state, discomfort, pauses, feels, workOn };
  emit();
  void load().then(() => writeJson(WORK_ON_KEY, workOn));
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
  snapshot = { checkIns: state, discomfort, pauses, feels, workOn };
  emit();
  void load().then(() => writeJson(PAUSE_KEY, pauses));
}

/** « Où ? » (zone) ou « C'est passé » (null). */
export function saveDiscomfort(horseId: string, zone: DiscomfortZone | null, now: Date = new Date()) {
  discomfort = withDiscomfort(discomfort, horseId, zone, now);
  snapshot = { checkIns: state, discomfort, pauses, feels, workOn };
  emit();
  void load().then(() => writeJson(DISCOMFORT_KEY, discomfort));
}

export function saveCheckIn(horseId: string, value: CheckInState, now: Date = new Date()) {
  state = withCheckIn(state, horseId, value, now);
  snapshot = { checkIns: state, discomfort, pauses, feels, workOn };
  emit();
  void load().then(() => writeJson(KEY, state));
}

/** Déconnexion : rien ne reste pour le compte suivant. */
export function clearCheckIns() {
  state = {};
  discomfort = {};
  pauses = {};
  feels = {};
  workOn = {};
  snapshot = { checkIns: state, discomfort, pauses, feels, workOn };
  emit();
  void writeJson(PAUSE_KEY, {});
  void writeJson(WORK_ON_KEY, {});
  setFirstName("");
  void writeJson(KEY, {});
  void writeJson(DISCOMFORT_KEY, {});
  void writeJson(FEEL_KEY, {});
}
