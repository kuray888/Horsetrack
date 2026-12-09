import { useSyncExternalStore } from "react";
import { readJson, writeJson } from "@/lib/localStore";

/** Prénom du cavalier (Profil > Réglages, 1.4.0) : « Bonsoir Anis ». Sur
 * l'appareil seulement, effacé à la déconnexion ; jamais envoyé à l'IA. */
const KEY = "rider_first_name_v1";
let value = "";
let touched = false;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function load() {
  loading ??= readJson<string>(KEY, "").then((v) => {
    if (!touched) value = typeof v === "string" ? v : "";
    emit();
  });
  return loading;
}

export function useFirstName(): string {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      void load();
      return () => listeners.delete(l);
    },
    () => value,
    () => value
  );
}

export function setFirstName(next: string) {
  value = next.trim().slice(0, 30);
  touched = true;
  emit();
  void load().then(() => writeJson(KEY, value));
}
