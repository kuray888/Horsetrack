/**
 * Couleurs des paliers (bronze, argent, or) de la rosette de la saison
 * (progress/seasonRosette.ts) : des métaux, les mêmes dans toutes les
 * palettes, claires comme sombres. Le texte ne se pose jamais dessus.
 */
export const MEDAL_COLORS = ["#b0743f", "#9aa3ad", "#c9972b"] as const;

/** Couleur du palier `tier` (1 = bronze… 3 = or), null avant le bronze. */
export function medalColor(tier: number): string | null {
  return tier >= 1 ? MEDAL_COLORS[Math.min(tier, 3) - 1] : null;
}
