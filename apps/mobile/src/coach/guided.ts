import type { SessionStepPhase } from "@/lib/sessionContent";
import { exerciseById, libraryExercises, type LibraryExercise } from "@/coach/exerciseLibrary";
import { figureFor, type ArenaFigureId } from "@/coach/arenaFigures";

/**
 * Séance guidée (coach de la semaine, 1.4.0) : les exercices d'une séance,
 * une étape à la fois, avec un minuteur. Logique pure, testée (guided.test.ts).
 */

export type GuidedStep = {
  id: string;
  phase: SessionStepPhase;
  title: string;
  description: string;
  seconds: number;
  /** Figure de carrière à dessiner (coach/arenaFigures.ts), ou rien. */
  figure: ArenaFigureId | null;
};

const clean = (s: string) => s.replace(/\*\*/g, "").trim();

/** Exercices de la bibliothèque cités dans les notes (« • titre », écrites
 * par le coach, cf. plannedSessionFromSuggestion), dans l'ordre. */
export function exercisesFromNotes(notes: string): string[] {
  const byTitle = new Map(libraryExercises().map((e) => [clean(e.title), e.id]));
  return notes
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.startsWith("•"))
    .map((l) => byTitle.get(clean(l.slice(1))))
    .filter((id): id is string => !!id);
}

const DEFAULT_MINUTES: Record<SessionStepPhase, number> = { ECHAUFFEMENT: 10, CORPS_DE_SEANCE: 10, RETOUR_AU_CALME: 5 };

/** Durée d'une étape : les minutes écrites dans le titre (« 8 min pas + 7 min
 * trot » = 15 min), sinon une durée type selon la phase. */
export function stepSeconds(title: string, phase: SessionStepPhase): number {
  const minutes = [...title.matchAll(/(\d+)\s*min\b/g)].reduce((n, m) => n + Number(m[1]), 0);
  return Math.min(60, minutes > 0 ? minutes : DEFAULT_MINUTES[phase]) * 60;
}

export function guidedSteps(ids: string[]): GuidedStep[] {
  return ids
    .map((id) => exerciseById(id))
    .filter((e): e is LibraryExercise => !!e)
    .map((e) => ({ id: e.id, phase: e.phase, title: clean(e.title), description: clean(e.description), seconds: stepSeconds(clean(e.title), e.phase), figure: figureFor(e) }));
}

/** Texte lu à voix haute au début d'une étape (séance guidée à l'écoute). */
export function stepSpeech(step: GuidedStep, index: number, total: number): string {
  return `${index + 1} / ${total}. ${step.title}. ${step.description}`;
}
