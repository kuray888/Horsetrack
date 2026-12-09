import { useSyncExternalStore } from "react";
import { readJson, writeJson } from "@/lib/localStore";

/** Carte « Ton avis » : première ouverture de l'Accueil et réponse donnée
 * (ou carte fermée). Sur l'appareil. */
type State = { firstSeen: string; done: boolean } | null;
const KEY = "feedback_card_v1";
let state: State = null;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function load() {
  loading ??= readJson<State>(KEY, null).then((v) => {
    state = v && typeof v.firstSeen === "string" ? v : { firstSeen: new Date().toISOString(), done: false };
    if (!v) void writeJson(KEY, state);
    emit();
  });
  return loading;
}

export function useFeedbackCardState(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      void load();
      return () => listeners.delete(l);
    },
    () => state,
    () => state
  );
}

export function markFeedbackDone() {
  if (!state) return;
  state = { ...state, done: true };
  emit();
  void writeJson(KEY, state);
}
