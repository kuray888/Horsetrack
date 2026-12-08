import { useSyncExternalStore } from "react";
import { readJson, writeJson } from "@/lib/localStore";
import type { TabKey } from "@/onboarding/tabTips";

/** Bulles d'aide déjà fermées, sur l'appareil (cf. onboarding/tabTips.ts). */
const KEY = "tab_tips_seen_v1";
let state: { loaded: boolean; seen: string[] } = { loaded: false, seen: [] };
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function load() {
  loading ??= readJson<string[]>(KEY, []).then((v) => {
    state = { loaded: true, seen: [...new Set([...(Array.isArray(v) ? v : []), ...state.seen])] };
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

export function dismissTabTip(tab: TabKey) {
  if (state.seen.includes(tab)) return;
  state = { ...state, seen: [...state.seen, tab] };
  emit();
  void load().then(() => writeJson(KEY, state.seen));
}
