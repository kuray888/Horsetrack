import { useSyncExternalStore } from "react";
import { readJson, writeJson } from "@/lib/localStore";
import type { TabKey } from "@/onboarding/tabTips";

/** Bulles d'aide déjà fermées, sur l'appareil (cf. onboarding/tabTips.ts). */
const KEY = "tab_tips_seen_v1";
const ENABLED_KEY = "tab_tips_enabled_v1";
let state: { loaded: boolean; enabled: boolean; seen: string[] } = { loaded: false, enabled: false, seen: [] };
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function load() {
  loading ??= Promise.all([readJson<string[]>(KEY, []), readJson<boolean>(ENABLED_KEY, false)]).then(([v, e]) => {
    state = { loaded: true, enabled: state.enabled || e === true, seen: [...new Set([...(Array.isArray(v) ? v : []), ...state.seen])] };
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

export function useTabTipsState() {
  return useSyncExternalStore(subscribe, get, get);
}

export function dismissTabTip(tab: TabKey | "welcome") {
  if (state.seen.includes(tab)) return;
  state = { ...state, seen: [...state.seen, tab] };
  emit();
  void load().then(() => writeJson(KEY, state.seen));
}

/** Fin de l'onboarding (compte qui découvre l'app) : les bulles s'allument. */
export function enableTabTips() {
  if (state.enabled) return;
  state = { ...state, enabled: true };
  emit();
  void load().then(() => writeJson(ENABLED_KEY, true));
}

/** Développement seulement (horsetrack://dev-preview?tour=1) : rejouer la
 * visite d'accueil et les bulles comme un compte neuf. */
export function resetTabTipsForDev() {
  if (!__DEV__) return;
  state = { loaded: true, enabled: true, seen: [] };
  emit();
  void writeJson(KEY, []);
  void writeJson(ENABLED_KEY, true);
}
