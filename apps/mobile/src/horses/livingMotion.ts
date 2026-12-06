import type { HorseMood } from "@/horses/livingHorse";
import type { GestureKind } from "@/horses/gestures";

/**
 * Mise en scène du cheval vivant (1.4.0) — logique pure, testée : où
 * scintillent les étincelles selon l'humeur, quels signes montent pour un
 * geste. Positions en fraction de la taille du dessin (0 à 1).
 */
export type BurstKind = GestureKind | "touch";
export type IconName = "heart" | "carrot" | "star-four-points" | "horseshoe" | "creation";

export type Sparkle = { x: number; y: number; size: number; delay: number };

const SPOTS: Sparkle[] = [
  { x: 0.12, y: 0.18, size: 12, delay: 0 },
  { x: 0.86, y: 0.12, size: 10, delay: 700 },
  { x: 0.92, y: 0.55, size: 12, delay: 1300 },
  { x: 0.06, y: 0.62, size: 10, delay: 400 },
  { x: 0.5, y: 0.04, size: 8, delay: 1000 },
  { x: 0.7, y: 0.32, size: 8, delay: 1700 },
];

/** Plus le cheval est heureux, plus ça scintille ; « il t'attend » reste
 * doux (une étincelle), jamais un cheval éteint ou triste. */
export function sparklesFor(mood: HorseMood): Sparkle[] {
  const count = { rayonnant: 6, content: 4, calme: 2, attend: 1 }[mood];
  return SPOTS.slice(0, count);
}

const BURST_ICONS: Record<BurstKind, IconName[]> = {
  carotte: ["carrot", "heart", "carrot", "heart"],
  pansage: ["creation", "star-four-points", "creation", "star-four-points"],
  calin: ["heart", "heart", "heart", "heart"],
  touch: ["heart", "horseshoe", "heart"],
};

/** Signes qui montent autour de la tête du cheval, étalés et légèrement déviés. */
export function burstFor(kind: BurstKind): { icon: IconName; x: number; y: number; drift: number }[] {
  const icons = BURST_ICONS[kind];
  return icons.map((icon, i) => {
    const spread = icons.length === 1 ? 0.5 : i / (icons.length - 1);
    return { icon, x: 0.3 + spread * 0.55, y: 0.3 + (i % 2) * 0.12, drift: i % 2 === 0 ? -1 : 1 };
  });
}

/**
 * Courbe d'opacité d'une étincelle sur un cycle (0 → 1) : éteinte, s'allume
 * à sa phase (0 à 1), s'éteint, éteinte. Points strictement croissants (exigé
 * par Animated.interpolate), même tout en fin de cycle.
 */
export function twinkleCurve(phase: number): { inputRange: number[]; outputRange: number[] } {
  const p = Math.min(Math.max(phase, 0), 0.9);
  const points: [number, number][] = [
    [0, 0.15],
    [p, 0.15],
    [p + 0.05, 1],
    [p + 0.1, 0.15],
    [1, 0.15],
  ];
  const kept = points.filter(([x], i) => i === 0 || x > points[i - 1][0]);
  return { inputRange: kept.map(([x]) => x), outputRange: kept.map(([, y]) => y) };
}
