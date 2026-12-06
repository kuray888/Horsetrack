/**
 * Geste du jour (cheval vivant, 1.5.0) : un toucher sur la carte du cheval,
 * comme le rendez-vous quotidien de Finch. Ne compte que pour l'humeur
 * (cf. horses/livingHorse.ts) ; gardé sur l'appareil seulement.
 * Logique pure, testée (gestures.test.ts).
 */

export type GestureKind = "carotte" | "pansage" | "calin";
export const GESTURE_KINDS: readonly GestureKind[] = ["carotte", "pansage", "calin"];

export type Gesture = { kind: GestureKind; at: string };
export type GestureLog = Record<string, Gesture[]>;

/** Gestes gardés : de quoi dire « 12 carottes ce mois-ci », pas plus. */
export const GESTURE_KEEP_DAYS = 60;
const DAY_MS = 86_400_000;

const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** Ajoute un geste (un seul par cheval et par jour : le premier compte) et
 * oublie les plus anciens. Renvoie le même objet si rien ne change. */
export function addGesture(log: GestureLog, horseId: string, kind: GestureKind, now: Date = new Date()): GestureLog {
  const list = log[horseId] ?? [];
  if (list.some((g) => sameDay(new Date(g.at), now))) return log;
  const limit = now.getTime() - GESTURE_KEEP_DAYS * DAY_MS;
  return { ...log, [horseId]: [...list.filter((g) => new Date(g.at).getTime() >= limit), { kind, at: now.toISOString() }] };
}

/** Le geste d'aujourd'hui pour ce cheval, s'il y en a un. */
export function gestureToday(log: GestureLog, horseId: string, now: Date = new Date()): Gesture | null {
  return (log[horseId] ?? []).find((g) => sameDay(new Date(g.at), now)) ?? null;
}

/** Dates des gestes d'un cheval (pour horseMood). */
export function gestureDates(log: GestureLog, horseId: string | null | undefined): Date[] {
  return horseId ? (log[horseId] ?? []).map((g) => new Date(g.at)) : [];
}
