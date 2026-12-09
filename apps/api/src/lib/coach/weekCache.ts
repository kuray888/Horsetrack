import type { CoachSuggestion } from "@/lib/coach/schemas";

/**
 * Semaine composée par le coach (/api/coach/week), rangée une fois par
 * cheval et par semaine. Quand les jours changent (séance ajoutée, jour
 * coché, jour passé), elle est refaite — au plus MAX_WEEK_REGENERATIONS
 * fois : au-delà, l'ancienne est relue et l'app garde le calcul du code pour
 * les jours nouveaux (cf. mergeWeek). Sans cette borne, cocher et décocher
 * un jour relançait Claude à chaque fois. Pur, testé.
 */
export const MAX_WEEK_REGENERATIONS = 3;

export type StoredWeek = { lang?: string; dates?: string; days?: CoachSuggestion[]; regenerations?: number };

export function weekCacheDecision(stored: StoredWeek | undefined, lang: string, dates: string): "serve" | "generate" {
  if (!stored?.days) return "generate";
  if (stored.lang === lang && stored.dates === dates) return "serve";
  return (stored.regenerations ?? 0) >= MAX_WEEK_REGENERATIONS ? "serve" : "generate";
}
