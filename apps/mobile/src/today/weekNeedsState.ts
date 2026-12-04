import { clampWeeklyTarget, WEEK_NEEDS, type WeekNeed } from "@/today/weekNeeds";

/**
 * Ce que « La semaine de {cheval} » garde sur l'appareil (logique pure,
 * testée dans weekNeedsState.test.ts ; stockage dans weekNeedsStore.ts) :
 * - l'objectif de jours de mouvement réglé pour chaque cheval ;
 * - par cheval et par semaine (clé : le lundi), les besoins déjà remplis
 *   (verrou : rien ne baisse pendant la semaine) et l'objectif de cette
 *   semaine-là. Une semaine aux 3 besoins devient un tampon du Carnet de vie,
 *   acquis pour de bon : changer l'objectif ensuite ne l'efface pas.
 */
export type WeekRecord = { needs: WeekNeed[]; target: number };
export type WeekNeedsState = {
  targets: Record<string, number>;
  weeks: Record<string, Record<string, WeekRecord>>;
};

export const EMPTY_WEEK_NEEDS_STATE: WeekNeedsState = { targets: {}, weeks: {} };
const MAX_WEEKS_PER_HORSE = 60;

export function targetFor(state: WeekNeedsState, horseId: string, fallback: number): number {
  const v = state.targets[horseId];
  return typeof v === "number" ? clampWeeklyTarget(v) : fallback;
}

export function setTarget(state: WeekNeedsState, horseId: string, target: number): WeekNeedsState {
  const v = clampWeeklyTarget(target);
  if (state.targets[horseId] === v) return state;
  return { ...state, targets: { ...state.targets, [horseId]: v } };
}

export function latchedFor(state: WeekNeedsState, horseId: string, weekKey: string): ReadonlySet<WeekNeed> {
  return new Set(state.weeks[horseId]?.[weekKey]?.needs ?? []);
}

export function latchNeeds(state: WeekNeedsState, horseId: string, weekKey: string, needs: readonly WeekNeed[], target: number): WeekNeedsState {
  const horseWeeks = state.weeks[horseId] ?? {};
  const prev = horseWeeks[weekKey];
  const have = new Set(prev?.needs ?? []);
  const added = needs.filter((n) => !have.has(n));
  if (added.length === 0) return state;
  const merged = WEEK_NEEDS.filter((n) => have.has(n) || added.includes(n));
  // L'objectif d'une semaine se fige au premier besoin rempli : le tampon
  // garde l'objectif sous lequel il a été gagné.
  const nextWeeks: Record<string, WeekRecord> = { ...horseWeeks, [weekKey]: { needs: merged, target: prev?.target ?? clampWeeklyTarget(target) } };
  const keys = Object.keys(nextWeeks).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX_WEEKS_PER_HORSE))) delete nextWeeks[k];
  return { ...state, weeks: { ...state.weeks, [horseId]: nextWeeks } };
}

/** Semaines aux 3 besoins remplis, la plus récente d'abord. */
export function completedWeeks(state: WeekNeedsState, horseId: string): { weekKey: string; target: number }[] {
  return Object.entries(state.weeks[horseId] ?? {})
    .filter(([, r]) => WEEK_NEEDS.every((n) => r.needs.includes(n)))
    .map(([weekKey, r]) => ({ weekKey, target: r.target }))
    .sort((a, b) => (a.weekKey < b.weekKey ? 1 : -1));
}
