/**
 * Quand le cavalier peut monter (jours, durée), par cheval — sert au plan de
 * la semaine (coach/weekPlan.ts). Sur l'appareil, comme l'objectif de la
 * semaine. Logique pure, testée (availability.test.ts) ; magasin dans
 * availabilityStore.ts.
 */

import type { Discipline, HorseWorkload } from "@/onboarding/store";

/** Terrain et matériel (1.4.0) : ce qu'on a pour travailler. Absent = tout
 * est possible (comptes existants : rien ne change). */
export type Grounds = {
  poles: boolean;
  jumps: boolean;
  trails: boolean;
  /** Où il monte (décision du 2026-12-13). Absent = on ne sait pas, tout est
   * possible. `trails` suit « extérieur ». */
  places?: Place[];
  /** Taille de la carrière ou du manège, s'il en a un. Gardée et donnée au coach IA. */
  arenaSize?: ArenaSize | null;
  /** Des cavalettis. Absent = comme les barres. */
  cavaletti?: boolean;
};
export const DEFAULT_GROUNDS: Grounds = { poles: true, jumps: true, trails: true };

export type Place = "arena" | "indoor" | "trails" | "roundPen" | "field";
export const PLACES: readonly Place[] = ["arena", "indoor", "trails", "roundPen", "field"];
export type ArenaSize = "20x40" | "20x60" | "larger";
export const ARENA_SIZES: readonly ArenaSize[] = ["20x40", "20x60", "larger"];

/** Les lieux connus, sinon tous (comptes d'avant : rien ne change). */
export const placesOf = (g: Grounds | null | undefined): readonly Place[] => g?.places ?? PLACES;
/** Les lieux cochés (rien si on ne sait pas), pour les écrans. */
export const chosenPlaces = (g: Grounds | null | undefined): readonly Place[] => g?.places ?? [];
/** Une carrière ou un manège : la taille a un sens. */
export const hasArena = (g: Grounds | null | undefined) => placesOf(g).some((p) => p === "arena" || p === "indoor");

/** Change les lieux : « extérieur » règle aussi les sorties (`trails`), et
 * sans carrière ni manège la taille n'a plus de sens. Pur, testé. */
export function withPlaces(g: Grounds, places: readonly Place[]): Grounds {
  const list = PLACES.filter((p) => places.includes(p));
  // Rien de coché = on ne sait pas : tout reste possible.
  if (list.length === 0) {
    const { places: _p, arenaSize: _s, ...rest } = g;
    return rest;
  }
  const next: Grounds = { ...g, places: list, trails: list.includes("trails") };
  if (!list.some((p) => p === "arena" || p === "indoor")) next.arenaSize = null;
  return next;
}

/** `otherDisciplines` : ce que le cheval fait aussi, en plus de sa discipline
 * principale (gardée sur le cheval, synchronisée). Sur l'appareil. */
export type Availability = { weekdays: number[]; minutes: number; grounds?: Grounds; otherDisciplines?: Discipline[] };
export type AvailabilityState = Record<string, Availability>;

export const DEFAULT_AVAILABILITY: Availability = { weekdays: [1, 2, 3, 4, 5, 6, 7], minutes: 45 };
export const MINUTES_CHOICES = [30, 45, 60, 90] as const;

export function availabilityFor(state: AvailabilityState, horseId: string): Availability {
  return state[horseId] ?? DEFAULT_AVAILABILITY;
}

export function withAvailability(state: AvailabilityState, horseId: string, a: Availability): AvailabilityState {
  const weekdays = [...new Set(a.weekdays.filter((d) => d >= 1 && d <= 7))].sort((x, y) => x - y);
  return {
    ...state,
    [horseId]: {
      weekdays: weekdays.length ? weekdays : [6],
      minutes: Math.max(15, Math.min(120, Math.round(a.minutes))),
      ...(a.grounds ? { grounds: a.grounds } : state[horseId]?.grounds ? { grounds: state[horseId].grounds } : {}),
      ...((a.otherDisciplines ?? state[horseId]?.otherDisciplines)
        ? { otherDisciplines: [...new Set(a.otherDisciplines ?? state[horseId]?.otherDisciplines)] }
        : {}),
    },
  };
}

/** Séance offerte d'un compte gratuit, une fois pour toutes. */
export type FreeOffer = { week: string; day: string };

/**
 * Jour de la séance offerte à un compte gratuit (décision du 2026-12-08) :
 * UNE, la première préparée, visible en détail toute sa semaine. Le jour est
 * retenu : planifier la séance offerte ne doit jamais en « offrir » une
 * autre. `proposed` : jours (ISO) des séances proposées cette semaine.
 */
export function offeredDay(used: FreeOffer | null, week: string, proposed: string[]): string | null {
  if (!used) return proposed[0] ?? null;
  if (used.week !== week) return null;
  return proposed.includes(used.day) ? used.day : null;
}

/** Disponibilités saisies pendant l'onboarding, avant que le cheval ait son
 * identifiant : recopiées sur le cheval créé à la fin (useFinishOnboarding). */
export const ONBOARDING_AVAILABILITY_KEY = "onboarding";

/** Rythme de la semaine (objectif « Bouger ») déduit des jours cochés. */
export function workloadFromDays(days: number): HorseWorkload {
  if (days >= 7) return "DAILY";
  if (days >= 5) return "FIVE_TO_SIX";
  if (days >= 3) return "THREE_TO_FOUR";
  return "ONE_TO_TWO";
}

/** Le matériel, tel qu'on le coche. Cavalettis absents = comme les barres. */
export type Kit = "poles" | "cavaletti" | "jumps";
export const KITS: readonly Kit[] = ["poles", "cavaletti", "jumps"];
export const kitOn = (g: Grounds, k: Kit): boolean => (k === "cavaletti" ? (g.cavaletti ?? g.poles) : g[k]);
export const withKit = (g: Grounds, k: Kit, on: boolean): Grounds => ({ ...g, [k]: on });
