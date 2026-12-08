import { HEALTH_APPOINTMENT_TYPES, weekStart } from "@/lib/progress";

/**
 * Rosette de la saison (1.4.0) : le visuel central de la fiche du cheval, qui
 * s'enrichit avec la régularité. Logique pure, testée (seasonRosette.test.ts),
 * calculée des données synchronisées : identique sur tous les appareils et
 * pour toute l'équipe, jamais perdue (décision du 2026-12-04).
 *
 * - Saison = trimestre civil. Un ruban par semaine active (mêmes règles que la
 *   série : séance faite ou repos, soin passé, souvenir), dans l'ordre où ils
 *   ont été gagnés. Les semaines vides ne laissent pas de trou : rien ne
 *   montre un échec, rien ne baisse.
 * - Couleurs du ruban : ce qui a été fait cette semaine-là (bouger, soin,
 *   souvenir).
 * - Paliers bronze 4, argent 8, or 12 rubans (premier palier facile, comme le
 *   défi du mois). À la fin de la saison, la rosette rejoint la vitrine et une
 *   nouvelle commence : on recommence sans rien perdre.
 */
export type RibbonCat = "bouger" | "soin" | "souvenir";
export type Ribbon = { weekKey: string; cats: RibbonCat[] };
export type Season = { year: number; quarter: 1 | 2 | 3 | 4; start: Date; end: Date };
export type PastSeason = { year: number; quarter: number; ribbons: number; tier: number };
export type SeasonRosette = { season: Season; ribbons: Ribbon[]; tier: number; nextTierAt: number | null; past: PastSeason[] };

export const ROSETTE_TIERS = [4, 8, 12] as const;
const CAT_ORDER: RibbonCat[] = ["bouger", "soin", "souvenir"];

type SessionLike = { horseId: string | null; date: Date; completed: boolean; activityType: string };
type AppointmentLike = { horseId: string | null; date: Date; type: string };
type JournalLike = { horseId: string | null; date: Date };

const pad = (n: number) => String(n).padStart(2, "0");
const keyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function seasonOf(d: Date): Season {
  const q = Math.floor(d.getMonth() / 3);
  return { year: d.getFullYear(), quarter: (q + 1) as Season["quarter"], start: new Date(d.getFullYear(), q * 3, 1), end: new Date(d.getFullYear(), q * 3 + 3, 1) };
}

/** Frise du flot (fiche du cheval) : un groupe de cases par palier (4, 8,
 * 12 rubans), chacun fermé par son flot (bronze, argent, or). */
export function flotSegments(ribbons: number): { tier: number; filled: number; reached: boolean }[] {
  return ROSETTE_TIERS.map((at, i) => {
    const from = i === 0 ? 0 : ROSETTE_TIERS[i - 1];
    const size = at - from;
    return { tier: i + 1, filled: Math.max(0, Math.min(size, ribbons - from)), reached: ribbons >= at };
  });
}

export function tierFor(ribbons: number): number {
  return ROSETTE_TIERS.filter((n) => ribbons >= n).length;
}

export function seasonRosette({
  horseId,
  sessions,
  appointments = [],
  journal = [],
  now,
}: {
  horseId: string;
  sessions: readonly SessionLike[];
  appointments?: readonly AppointmentLike[];
  journal?: readonly JournalLike[];
  now: Date;
}): SeasonRosette {
  const t = now.getTime();
  // Semaine (lundi) → catégories. Une semaine appartient à la saison de son lundi.
  const weeks = new Map<number, Set<RibbonCat>>();
  const add = (d: Date, c: RibbonCat) => {
    const w = weekStart(d).getTime();
    const set = weeks.get(w) ?? new Set<RibbonCat>();
    set.add(c);
    weeks.set(w, set);
  };
  for (const s of sessions) if (s.horseId === horseId && s.completed && s.date.getTime() <= t) add(s.date, "bouger");
  for (const a of appointments) if (a.horseId === horseId && HEALTH_APPOINTMENT_TYPES.has(a.type) && a.date.getTime() <= t) add(a.date, "soin");
  for (const j of journal) if (j.horseId === horseId && j.date.getTime() <= t) add(j.date, "souvenir");

  const season = seasonOf(now);
  const ribbons: Ribbon[] = [];
  const pastCounts = new Map<string, { year: number; quarter: number; ribbons: number }>();
  for (const w of [...weeks.keys()].sort((a, b) => a - b)) {
    const monday = new Date(w);
    const cats = CAT_ORDER.filter((c) => weeks.get(w)!.has(c));
    if (monday >= season.start && monday < season.end) {
      ribbons.push({ weekKey: keyOf(monday), cats });
    } else if (monday < season.start) {
      const s = seasonOf(monday);
      const k = `${s.year}-${s.quarter}`;
      const prev = pastCounts.get(k) ?? { year: s.year, quarter: s.quarter, ribbons: 0 };
      prev.ribbons++;
      pastCounts.set(k, prev);
    }
  }
  const tier = tierFor(ribbons.length);
  const past = [...pastCounts.values()]
    .sort((a, b) => b.year - a.year || b.quarter - a.quarter)
    .map((p) => ({ ...p, tier: tierFor(p.ribbons) }));
  return { season, ribbons, tier, nextTierAt: ROSETTE_TIERS[tier] ?? null, past };
}
