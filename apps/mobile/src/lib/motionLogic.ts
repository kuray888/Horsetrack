/**
 * Logique pure des animations Reanimated (cf. components/motion) : testée
 * sans React Native.
 */

/** Largeur minimale d'une barre, pour qu'une progression à 0 reste visible. */
export const MIN_BAR_FRACTION = 0.04;

/** Part remplie d'une barre de progression, entre MIN_BAR_FRACTION et 1. */
export function barFraction(current: number, target: number): number {
  if (!Number.isFinite(current) || !Number.isFinite(target) || target <= 0) return MIN_BAR_FRACTION;
  return Math.max(MIN_BAR_FRACTION, Math.min(1, current / target));
}

/** Une coche « saute » seulement quand l'utilisateur vient de la remplir :
 * jamais à l'ouverture d'un écran déjà coché, jamais en décochant, jamais
 * avec « Réduire les animations ». */
export function shouldPop(s: { wasOn: boolean; isOn: boolean; mounted: boolean; reduceMotion: boolean }): boolean {
  return s.mounted && !s.reduceMotion && !s.wasOn && s.isOn;
}
