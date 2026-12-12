import type { SessionStepPhase } from "@/lib/sessionContent";
import { exerciseById, libraryExercises, type LibraryExercise } from "@/coach/exerciseLibrary";
import { figureFor, type ArenaFigureId } from "@/coach/arenaFigures";
import { t } from "@/i18n";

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
  /** Durée devinée selon la phase (aucune minute dans le titre) : dite « environ ». */
  estimated: boolean;
  /** Les temps du titre (« 8 min pas + 7 min trot »), pour annoncer le changement. */
  segments: StepSegment[];
  /** Le matériel de la séance dont l'exercice est tiré. */
  equipment: string[];
};

export type StepSegment = { seconds: number; label: string };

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

/** Les temps d'un titre « 8 min pas (…) + 7 min trot, 2 mains » : un par
 * « N min … » séparé par « + ». Vide s'il n'y en a qu'un (rien à annoncer). */
export function titleSegments(title: string): StepSegment[] {
  const parts = title
    .split(/\s\+\s/)
    .map((p) => p.trim().match(/^(\d+)\s*min\s+(.+)$/))
    .filter((m): m is RegExpMatchArray => !!m)
    .map((m) => ({ seconds: Number(m[1]) * 60, label: m[2].split(/[(,]/)[0].trim() }))
    .filter((p) => p.label.length > 0);
  return parts.length >= 2 ? parts : [];
}

/** La description en points courts (quatre au plus) : plus facile à suivre
 * qu'un paragraphe. Les phrases en trop sont regroupées dans le dernier. */
export function instructionPoints(description: string): string[] {
  const sentences = description.match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g)?.map((x) => x.trim()).filter(Boolean) ?? [];
  if (sentences.length <= 4) return sentences;
  return [...sentences.slice(0, 3), sentences.slice(3).join(" ")];
}

export function guidedSteps(ids: string[]): GuidedStep[] {
  return ids
    .map((id) => exerciseById(id))
    .filter((e): e is LibraryExercise => !!e)
    .map((e) => {
      const title = clean(e.title);
      return {
        id: e.id,
        phase: e.phase,
        title,
        description: clean(e.description),
        seconds: stepSeconds(title, e.phase),
        figure: figureFor(e),
        estimated: !/\d+\s*min\b/.test(title),
        segments: titleSegments(title),
        equipment: e.equipment,
      };
    });
}

/** L'aperçu d'une séance avant de commencer : combien, combien de temps, quoi prévoir. */
export function sessionOverview(steps: readonly GuidedStep[]): { count: number; minutes: number; equipment: string[] } {
  return {
    count: steps.length,
    minutes: Math.round(steps.reduce((n, s) => n + s.seconds, 0) / 60),
    // « Aucun matériel particulier » n'est pas du matériel à prévoir.
    equipment: [...new Set(steps.flatMap((s) => s.equipment.map(clean)))].filter((e) => !/^aucun\b/i.test(e) && !/^no\b/i.test(e)),
  };
}

/** Lu au tout début : ce qui attend le cavalier, avant le premier exercice. */
export function introSpeech(steps: readonly GuidedStep[]): string {
  const o = sessionOverview(steps);
  return t("{n} exercices, environ {minutes} minutes. Je te guide pas à pas.", { n: o.count, minutes: o.minutes });
}

/** Lu quand un temps du titre change (« 8 min pas + 7 min trot »). */
export function segmentSpeech(segment: StepSegment): string {
  return t("Maintenant : {label}, {minutes} minutes.", { label: segment.label, minutes: Math.round(segment.seconds / 60) });
}

/** Texte lu à voix haute au début d'une étape (séance guidée à l'écoute). */
export function stepSpeech(step: GuidedStep, index: number, total: number): string {
  return `${index + 1} / ${total}. ${step.title}. ${step.description}`;
}
