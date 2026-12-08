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

/** Délai d'apparition du ruban `index` (sur `count` gagnés) : 70 ms de pas,
 * resserré pour qu'une saison pleine se dessine en moins de 600 ms. */
export function ribbonDelay(index: number, count: number): number {
  const step = count > 1 ? Math.min(70, 600 / (count - 1)) : 0;
  return Math.round(index * step);
}

/** Feuille tirée vers le bas puis lâchée : se ferme-t-elle ? Assez tirée
 * (120 pt), ou lancée vite après un vrai début de geste (20 pt). Fonction
 * appelée sur le fil d'interface (geste) : marquée worklet. */
export function shouldDismissSheet(dy: number, vy: number): boolean {
  "worklet";
  return dy > 120 || (dy > 20 && vy > 900);
}

/** Position et largeur de la pastille d'un sélecteur segmenté (`count`
 * onglets égaux dans `width`, marge intérieure et écart de 4 pt). */
export function segmentOffset(index: number, width: number, count: number): { x: number; width: number } {
  const pad = 4;
  const gap = 4;
  const w = width > 0 ? (width - pad * 2 - gap * (count - 1)) / count : 0;
  return { x: w > 0 ? pad + index * (w + gap) : pad, width: w };
}

/** Titre écrit lettre à lettre (onboarding) : la part déjà écrite, avec le
 * mot mis en avant (italique terracotta) gardé à sa place. */
export function typedParts(title: string, accent: string | null | undefined, n: number): { before: string; accent: string; after: string } {
  const at = accent ? title.indexOf(accent) : -1;
  if (at < 0 || !accent) return { before: title.slice(0, n), accent: "", after: "" };
  const end = at + accent.length;
  return {
    before: title.slice(0, Math.min(n, at)),
    accent: n > at ? title.slice(at, Math.min(n, end)) : "",
    after: n > end ? title.slice(end, n) : "",
  };
}

/** Une lettre toutes les 22 ms ; un titre long s'écrit par paquets pour ne
 * jamais dépasser une seconde. */
export const TYPE_TICK_MS = 22;
export function typingStep(length: number): number {
  return Math.max(1, Math.ceil((length * TYPE_TICK_MS) / 1000));
}
