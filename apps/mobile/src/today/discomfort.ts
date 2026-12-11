import { dayKeyOf } from "@/today/checkIn";
import { t } from "@/i18n";

/**
 * Gêne localisée (1.4.0) : « Où ? » après « Un peu raide » ou « Il boite ».
 * Contrairement à la réponse du jour, la gêne dure jusqu'à « C'est passé »
 * (21 jours au plus) et le coach allège ses séances tant qu'elle est là
 * (coach/constraints.ts) ; au-delà de 3 jours, l'app conseille l'avis du
 * vétérinaire. Jamais de diagnostic. Pur, testé.
 */
export type DiscomfortZone = "front_left" | "front_right" | "hind_left" | "hind_right" | "back" | "neck";
export const DISCOMFORT_ZONES: readonly DiscomfortZone[] = ["front_left", "front_right", "hind_left", "hind_right", "back", "neck"];

export type DiscomfortMap = Record<string, { zone: DiscomfortZone; since: string }>;

/** Une gêne dure au plus 21 jours (« C'est passé » avant). */
export const DISCOMFORT_MAX_DAYS = 21;
const MAX_DAYS = DISCOMFORT_MAX_DAYS;
const DAY_MS = 86_400_000;

export function withDiscomfort(map: DiscomfortMap, horseId: string, zone: DiscomfortZone | null, now: Date): DiscomfortMap {
  const next = { ...map };
  if (zone === null) delete next[horseId];
  // Même zone : on garde la date de début (la gêne dure).
  else if (next[horseId]?.zone !== zone) next[horseId] = { zone, since: dayKeyOf(now) };
  return next;
}

export function activeDiscomfort(map: DiscomfortMap, horseId: string, now: Date): { zone: DiscomfortZone; days: number } | null {
  const e = map[horseId];
  if (!e || !DISCOMFORT_ZONES.includes(e.zone) || !/^\d{4}-\d{2}-\d{2}$/.test(e.since)) return null;
  const [y, m, d] = e.since.split("-").map(Number);
  const start = new Date(y, m - 1, d);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((today.getTime() - start.getTime()) / DAY_MS) + 1;
  return days >= 1 && days <= MAX_DAYS ? { zone: e.zone, days } : null;
}

export function zoneLabel(zone: DiscomfortZone): string {
  switch (zone) {
    case "front_left":
      return t("antérieur gauche");
    case "front_right":
      return t("antérieur droit");
    case "hind_left":
      return t("postérieur gauche");
    case "hind_right":
      return t("postérieur droit");
    case "back":
      return t("dos");
    case "neck":
      return t("encolure");
  }
}

export const isLeg = (z: DiscomfortZone) => z !== "back" && z !== "neck";

/** Au-delà de 3 jours : demander l'avis du vétérinaire. */
export function discomfortLine(zone: DiscomfortZone, days: number): string {
  const base =
    days <= 1
      ? t("Gêne notée : {zone}. Ses séances sont allégées.", { zone: zoneLabel(zone) })
      : t("Gêne ({zone}) depuis {n} jours. Ses séances restent allégées.", { zone: zoneLabel(zone), n: days });
  return days > 3 ? `${base} ${t("Si ça dure, demande l'avis de ton vétérinaire.")}` : base;
}
