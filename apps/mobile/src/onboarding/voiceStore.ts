import { useSyncExternalStore } from "react";
import { readJson, writeJson } from "@/lib/localStore";

/** Bouton son de l'onboarding : Gin lit chaque écran. Éteint par défaut
 * (jamais de son qu'on n'a pas demandé). */
const KEY = "onboarding_voice_v1";
let on = false;
let touched = false;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function load() {
  loading ??= readJson<boolean>(KEY, false).then((v) => {
    if (!touched) on = v === true;
    emit();
  });
  return loading;
}

export function useOnboardingVoice(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      void load();
      return () => listeners.delete(l);
    },
    () => on,
    () => on
  );
}

export function setOnboardingVoice(next: boolean) {
  on = next;
  touched = true;
  emit();
  void load().then(() => writeJson(KEY, next));
}
