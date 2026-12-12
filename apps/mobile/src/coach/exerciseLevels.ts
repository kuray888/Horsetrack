/**
 * Difficulté des exercices du corps de séance (décision du 2026-12-12) : 1
 * facile, 2 moyen, 3 exigeant. Un programme commence par le niveau 1 et
 * monte au fil des phases (coach/program.ts, `levels` des PhaseLimits) : la
 * semaine 5 demande plus que la semaine 1 sur la même compétence, au lieu de
 * seulement changer d'exercice.
 *
 * Table à part du contenu (lib/sessionContent.ts) pour être relue d'un coup
 * par un enseignant. Clé : « TYPE.variante.étape » (identifiant stable de la
 * bibliothèque). Absent = niveau 2 ; l'échauffement et le retour au calme ne
 * sont pas classés. Ce classement ne remplace pas les niveaux exigés
 * (`minRiderLevel`, Galop) : il ordonne ce qui est déjà permis.
 */
export type ExerciseLevel = 1 | 2 | 3;

export const EXERCISE_LEVELS: Readonly<Record<string, ExerciseLevel>> = {
  // Dressage — bases
  "DRESSAGE_BASICS.0.1": 2, // transitions trot-galop-trot
  "DRESSAGE_BASICS.0.2": 2, // voltes de 15 m, incurvation
  "DRESSAGE_BASICS.1.1": 2, // transitions descendantes galop-trot-pas
  "DRESSAGE_BASICS.1.2": 1, // serpentine au trot
  "DRESSAGE_BASICS.2.1": 2, // spirale
  "DRESSAGE_BASICS.2.2": 2, // variations de cadence
  "DRESSAGE_BASICS.3.1": 1, // pas-trot-pas
  "DRESSAGE_BASICS.3.2": 3, // cession à la jambe sur la diagonale
  "DRESSAGE_BASICS.4.1": 1, // doublers et changements de main
  "DRESSAGE_BASICS.4.2": 2, // arrêts nets
  // Assouplissement
  "ASSOUPLISSEMENT.0.1": 3, // épaule en dedans
  "ASSOUPLISSEMENT.0.2": 3, // appuyers au trot
  "ASSOUPLISSEMENT.1.1": 2, // cession à la jambe
  "ASSOUPLISSEMENT.1.2": 3, // trot rassemblé / moyen
  "ASSOUPLISSEMENT.2.1": 1, // huit de chiffre
  "ASSOUPLISSEMENT.2.2": 2, // transitions sur la volte
  "ASSOUPLISSEMENT.3.1": 2, // épaule en dedans au pas
  "ASSOUPLISSEMENT.3.2": 1, // 8 de chiffre, changement d'incurvation
  "ASSOUPLISSEMENT.4.1": 1, // trois cercles de 20 m
  "ASSOUPLISSEMENT.4.2": 1, // encolure basse
  // Barres au sol
  "BARRES_AU_SOL.0.1": 2, // distances variées
  "BARRES_AU_SOL.0.2": 2, // trot sans étriers
  "BARRES_AU_SOL.1.1": 1, // ligne de barres au trot
  "BARRES_AU_SOL.1.2": 2, // cavalettis bas
  "BARRES_AU_SOL.2.1": 2, // ligne sur une courbe
  "BARRES_AU_SOL.2.2": 3, // transitions sur une grille
  "BARRES_AU_SOL.3.1": 3, // éventail sur un cercle
  "BARRES_AU_SOL.3.2": 1, // ligne de 4 barres, 2 mains
  "BARRES_AU_SOL.4.1": 2, // 3 barres sur un cercle
  "BARRES_AU_SOL.4.2": 1, // transitions autour d'une barre
  // Obstacle
  "OBSTACLE.0.1": 1, // obstacles isolés
  "OBSTACLE.0.2": 2, // ligne de 2-3 obstacles
  "OBSTACLE.1.1": 3, // foulée d'appel
  "OBSTACLE.1.2": 3, // enchaînement, 3 changements de main
  "OBSTACLE.2.1": 2, // gymnastique
  "OBSTACLE.2.2": 2, // ligne en courbe
  "OBSTACLE.3.1": 1, // croisillon puis vertical au trot
  "OBSTACLE.3.2": 3, // ligne à 5 foulées au galop
  "OBSTACLE.4.1": 1, // petit vertical, abord au trot
  "OBSTACLE.4.2": 2, // croisillon sur un cercle
  // Sortie extérieure
  "SORTIE_EXTERIEURE.0.1": 2, // 20 min de trot
  "SORTIE_EXTERIEURE.0.2": 3, // galops de 400 m
  "SORTIE_EXTERIEURE.1.1": 3, // trot assis 20 min
  "SORTIE_EXTERIEURE.1.2": 3, // obstacles naturels
  "SORTIE_EXTERIEURE.2.1": 1, // alternance trot/pas
  "SORTIE_EXTERIEURE.2.2": 2, // éléments inhabituels
  "SORTIE_EXTERIEURE.3.1": 1, // montées et descentes au pas
  "SORTIE_EXTERIEURE.3.2": 2, // reprises de trot de 5 min
  "SORTIE_EXTERIEURE.4.1": 1, // trot par tranches de 3 min
  "SORTIE_EXTERIEURE.4.2": 1, // arrêts et départs au pas
  // Travail à pied
  "TRAVAIL_A_PIED.0.1": 1, // respect des distances
  "TRAVAIL_A_PIED.0.2": 2, // longe ou liberté, 2 allures
  "TRAVAIL_A_PIED.1.1": 1, // mener en main
  "TRAVAIL_A_PIED.1.2": 2, // arrêt, marche, reculer
  "TRAVAIL_A_PIED.2.1": 1, // slalom en main
  "TRAVAIL_A_PIED.2.2": 2, // immobilité prolongée
  "TRAVAIL_A_PIED.3.1": 2, // reculer puis avancer
  "TRAVAIL_A_PIED.3.2": 3, // déplacer hanches puis épaules
  "TRAVAIL_A_PIED.4.1": 2, // barre au sol en main
  "TRAVAIL_A_PIED.4.2": 1, // baisser la tête
  // Renforcement
  "RENFORCEMENT.0.1": 1, // transitions pas-trot-pas
  "RENFORCEMENT.0.2": 2, // montées de côte
  "RENFORCEMENT.1.1": 2, // reculer en séries
  "RENFORCEMENT.1.2": 2, // cercles de 10 m
  "RENFORCEMENT.2.1": 3, // allongements et raccourcissements
  "RENFORCEMENT.2.2": 1, // serpentine, jambe intérieure
  "RENFORCEMENT.3.1": 3, // trot-galop-trot sur le cercle
  "RENFORCEMENT.3.2": 2, // barres surélevées au pas
  "RENFORCEMENT.4.1": 1, // pas-arrêt-pas
  "RENFORCEMENT.4.2": 2, // cavalettis bas
};

/** Récupération : tout est doux. */
const ALL_EASY = new Set(["RECUPERATION"]);

export function exerciseLevel(id: string): ExerciseLevel {
  if (ALL_EASY.has(id.split(".")[0])) return 1;
  return EXERCISE_LEVELS[id] ?? 2;
}

/** Plage de niveaux permise pour le corps de séance d'une phase. */
export type LevelRange = { min: ExerciseLevel; max: ExerciseLevel };

/** Décale une plage d'un cran (bilan « mieux qu'en semaine 1 » : on démarre
 * plus haut), sans sortir de 1 à 3. */
export function shiftLevels(range: LevelRange, by: number): LevelRange {
  const clamp = (n: number) => Math.max(1, Math.min(3, n)) as ExerciseLevel;
  return { min: clamp(range.min + by), max: clamp(range.max + by) };
}
