import { goalProgram, type ProgramGoal } from "@/coach/programGoal";
import { GOAL_PROGRAM_WEEKS, type ProgramFocus } from "@/coach/program";
import type { Discipline } from "@/onboarding/store";

/**
 * « Créer mon programme » (audit du 2026-12-13) : 4 à 6 questions, une par
 * écran, réponses à toucher, ce qu'on sait déjà présélectionné. Le niveau du
 * cavalier n'est demandé que s'il manque ; la longueur seulement en Premium
 * (6 semaines sinon : jamais un paywall avant le résultat). Pur, testé.
 */
export type SetupStep = "goal" | "level" | "horse" | "rhythm" | "grounds" | "length";
export type HorseState = "fit" | "reprise" | "stop";

export function setupSteps(o: { hasRiderLevel: boolean; premium: boolean }): SetupStep[] {
  return ["goal", ...(o.hasRiderLevel ? [] : (["level"] as const)), "horse", "rhythm", "grounds", ...(o.premium ? (["length"] as const) : [])];
}

/** Où mènent les réponses : la fiche du programme, la page de l'arrêt (le
 * vétérinaire décide), ou le formulaire du concours s'il n'est pas noté. */
export type SetupDestination =
  | { to: "program"; params: { kind: "fitness" } | { kind: "focus"; focus: ProgramFocus }; weeks: number }
  | { to: "competition"; date: string }
  | { to: "add_competition" }
  | { to: "work_pause" };

export function setupDestination(a: {
  goal: ProgramGoal;
  horse: HorseState;
  weeks: number | null;
  discipline: Discipline | null;
  possible: readonly ProgramFocus[];
  /** Prochain concours noté pour ce cheval (AAAA-MM-JJ). */
  nextCompetition: string | null;
}): SetupDestination {
  // Blessé, malade ou au repos : pas de programme d'entraînement, c'est le vétérinaire qui décide.
  if (a.horse === "stop") return { to: "work_pause" };
  if (a.goal === "competition") return a.nextCompetition ? { to: "competition", date: a.nextCompetition } : { to: "add_competition" };
  const p = goalProgram(a.goal, { discipline: a.discipline, reopening: a.horse === "reprise", possible: a.possible });
  const weeks = a.weeks ?? GOAL_PROGRAM_WEEKS;
  // Un cheval qui reprend : d'abord la remise en forme, quel que soit l'objectif.
  if (a.horse === "reprise" || p.kind === "fitness") return { to: "program", params: { kind: "fitness" }, weeks };
  if (p.kind === "focus") return { to: "program", params: { kind: "focus", focus: p.focus }, weeks };
  return { to: "program", params: { kind: "fitness" }, weeks };
}
