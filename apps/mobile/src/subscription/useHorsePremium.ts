import { useEffect, useSyncExternalStore } from "react";
import { supabase } from "@/lib/supabase";
import { readJson, writeJson } from "@/lib/localStore";
import { useSubscription } from "@/subscription/store";
import { horsePremium } from "@/subscription/horsePremium";

/** Dernière réponse connue de horse_owner_has_premium par cheval partagé, gardée
 * sur l'appareil pour le hors-ligne. Relue au plus une fois par lancement. */
const KEY = "horse_owner_premium_v1";
let state: Record<string, boolean> = {};
let loaded: Promise<void> | null = null;
const asked = new Set<string>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function load() {
  if (!loaded) {
    loaded = readJson<Record<string, boolean>>(KEY, {}).then((v) => {
      state = { ...(v && typeof v === "object" ? v : {}), ...state };
      emit();
    });
  }
  return loaded;
}

async function refresh(horseId: string) {
  if (asked.has(horseId)) return;
  asked.add(horseId);
  // Hors ligne ou erreur : on pourra redemander au prochain montage de l'écran.
  const { data, error } = await supabase.rpc("horse_owner_has_premium", { _horse_id: horseId }).then(
    (r) => r,
    () => ({ data: null, error: true as const })
  );
  if (error || typeof data !== "boolean") {
    asked.delete(horseId);
    return;
  }
  await load();
  state = { ...state, [horseId]: data };
  emit();
  await writeJson(KEY, state);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  void load();
  return () => listeners.delete(l);
};

/** Premium pour ce cheval : le sien, ou celui du propriétaire d'un cheval partagé. */
export function useHorsePremium(horse: { id: string; sharedRole?: unknown } | null): boolean {
  const { isActiveOrTrialing } = useSubscription();
  const shared = !!horse?.sharedRole;
  const horseId = horse?.id ?? null;
  const owner = useSyncExternalStore(subscribe, () => (horseId ? (state[horseId] ?? null) : null), () => null);
  useEffect(() => {
    if (shared && horseId && !isActiveOrTrialing) void refresh(horseId).catch(() => {});
  }, [shared, horseId, isActiveOrTrialing]);
  return horsePremium({ ownPremium: isActiveOrTrialing, shared, ownerPremium: owner });
}

/** Changement de compte : rien ne suit. */
export async function clearHorseOwnerPremium(): Promise<void> {
  state = {};
  asked.clear();
  emit();
  await writeJson(KEY, {});
}
