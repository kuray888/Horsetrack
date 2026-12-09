import type { SessionType } from "@/lib/sessionContent";

/**
 * Exercices dessinés (1.4.0) : la figure d'un exercice sur une carrière de
 * 20 × 40 m (A à gauche, C à droite ; K E H en haut, F B M en bas), tracée
 * en SVG (components/ArenaFigure.tsx). Une dizaine de figures couvrent
 * l'essentiel, reconnues dans le titre de l'exercice ; rien n'est dessiné
 * quand l'exercice ne se fait pas en carrière ou sans déplacement (reculer,
 * étirements, côtes). Pur, testé.
 */
export type ArenaFigureId = "track" | "circle" | "eight" | "serpentine" | "diagonal" | "poles" | "lunge";

/** Coordonnées : 10 unités par mètre. */
export const ARENA = { width: 400, height: 200 } as const;

/** Lettres de la carrière et leur position. */
export const ARENA_LETTERS: readonly { letter: string; x: number; y: number }[] = [
  { letter: "A", x: 0, y: 100 },
  { letter: "K", x: 60, y: 0 },
  { letter: "E", x: 200, y: 0 },
  { letter: "H", x: 340, y: 0 },
  { letter: "C", x: 400, y: 100 },
  { letter: "M", x: 340, y: 200 },
  { letter: "B", x: 200, y: 200 },
  { letter: "F", x: 60, y: 200 },
];

const TRACK = "M 45 15 L 355 15 A 30 30 0 0 1 385 45 L 385 155 A 30 30 0 0 1 355 185 L 45 185 A 30 30 0 0 1 15 155 L 15 45 A 30 30 0 0 1 45 15";

/** `path` : le tracé du cavalier ; `length` : sa longueur approchée (pour le
 * dessiner progressivement) ; `marks` : des barres au sol, posées en travers. */
export const FIGURES: Record<ArenaFigureId, { path: string; length: number; marks?: string }> = {
  track: { path: TRACK, length: 1030 },
  circle: { path: "M 100 15 A 85 85 0 1 1 100 185 A 85 85 0 1 1 100 15", length: 535 },
  lunge: { path: "M 200 15 A 85 85 0 1 1 200 185 A 85 85 0 1 1 200 15", length: 535 },
  eight: { path: "M 200 100 A 60 60 0 0 0 80 100 A 60 60 0 0 0 200 100 A 60 60 0 0 1 320 100 A 60 60 0 0 1 200 100", length: 755 },
  serpentine: { path: "M 15 100 A 61.7 85 0 0 1 138.3 100 A 61.7 85 0 0 0 261.7 100 A 61.7 85 0 0 1 385 100", length: 700 },
  diagonal: { path: "M 15 100 L 15 45 A 30 30 0 0 1 45 15 L 60 15 L 340 185 L 355 185 A 30 30 0 0 0 385 155 L 385 100", length: 565 },
  poles: { path: TRACK, length: 1030, marks: "M 170 172 L 170 198 M 190 172 L 190 198 M 210 172 L 210 198 M 230 172 L 230 198" },
};

/** Types de séance qui ne se font pas en carrière. */
const OFF_ARENA: readonly SessionType[] = ["SORTIE_EXTERIEURE", "RECUPERATION"];

const RULES: readonly [RegExp, ArenaFigureId][] = [
  [/serpentine/, "serpentine"],
  [/huit|\b8 de chiffre/, "eight"],
  [/longe/, "lunge"],
  [/volte|cercle|spirale/, "circle"],
  [/diagonale|changements? de main|traversee|appuyer/, "diagonal"],
  [/barre|cavalet|obstacle|croisillon|vertical|gymnastique|ligne de \d/, "poles"],
];

/** Sans déplacement à dessiner. */
const NO_FIGURE = /reculer|etirement|immobilit|montee|pansage|observation|bilan|detente partagee|desensibilisation|grattouille/;

const normalize = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export function figureFor(exercise: { type: SessionType; title: string }): ArenaFigureId | null {
  if (OFF_ARENA.includes(exercise.type)) return null;
  const title = normalize(exercise.title);
  for (const [re, figure] of RULES) {
    if (!re.test(title)) continue;
    // À pied, seule la longe se dessine.
    if (exercise.type === "TRAVAIL_A_PIED" && figure !== "lunge") return null;
    return figure;
  }
  if (exercise.type === "TRAVAIL_A_PIED" || NO_FIGURE.test(title)) return null;
  return "track";
}
