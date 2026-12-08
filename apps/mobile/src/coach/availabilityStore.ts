import { useSyncExternalStore } from "react";
import { readJson, writeJson } from "@/lib/localStore";
import { withAvailability, type Availability, type AvailabilityState, type FreeOffer } from "@/coach/availability";

/** Disponibilités du cavalier par cheval et séance offerte (compte gratuit),
 * sur l'appareil. Même modèle que today/weekNeedsStore.ts. */

const KEY = "coach_availability_v1";
const OFFER_KEY = "coach_free_offer_v2";
type Stored = { availability: AvailabilityState; offer: FreeOffer | null };
let state: Stored = { availability: {}, offer: null };
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function load(): Promise<void> {
  if (!loading) {
    loading = Promise.all([readJson<AvailabilityState>(KEY, {}), readJson<FreeOffer | null>(OFFER_KEY, null)]).then(([a, o]) => {
      const stored = o && typeof o.week === "string" && typeof o.day === "string" ? o : null;
      state = {
        availability: { ...(a && typeof a === "object" ? a : {}), ...state.availability },
        offer: state.offer ?? stored,
      };
      emit();
    });
  }
  return loading;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  void load();
  return () => listeners.delete(listener);
}

const get = () => state;

export function useCoachAvailabilityState(): Stored {
  return useSyncExternalStore(subscribe, get, get);
}

/** Lecture immédiate (hors rendu) ; null si rien n'a été réglé. */
export function getCoachAvailability(horseId: string): Availability | null {
  return state.availability[horseId] ?? null;
}

export function setCoachAvailability(horseId: string, a: Availability) {
  state = { ...state, availability: withAvailability(state.availability, horseId, a) };
  emit();
  void load().then(() => writeJson(KEY, state.availability));
}

/** La séance offerte vient d'être montrée : ce jour-là, pour de bon. */
export function markFreeOfferUsed(offer: FreeOffer) {
  if (state.offer) return;
  state = { ...state, offer };
  emit();
  void load().then(() => writeJson(OFFER_KEY, offer));
}

/** Changement de compte : rien ne suit. */
export async function clearCoachAvailability(): Promise<void> {
  state = { availability: {}, offer: null };
  emit();
  await Promise.all([writeJson(KEY, {}), writeJson(OFFER_KEY, null)]);
}
