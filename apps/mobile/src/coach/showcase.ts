import type { Discipline } from "@/onboarding/store";
import { FIGURES, figureFor, type ArenaFigureId } from "@/coach/arenaFigures";
import type { LibraryExercise } from "@/coach/exerciseLibrary";

/**
 * Vitrine de l'onglet Coach : un exercice dessiné par figure (cercle, huit,
 * serpentine…), pour montrer d'un coup d'œil que les exercices s'animent.
 * Ceux de la discipline du cheval d'abord, puis les bases communes ; jamais
 * un exercice d'une autre discipline. Pur, testé.
 */
export function figureShowcase(
  exercises: readonly LibraryExercise[],
  discipline: Discipline | null | undefined,
  max: number = Object.keys(FIGURES).length
): { figure: ArenaFigureId; exercise: LibraryExercise }[] {
  const fits = (e: LibraryExercise) => e.disciplines.length === 0 || (!!discipline && e.disciplines.includes(discipline));
  const own = (e: LibraryExercise) => !!discipline && e.disciplines.includes(discipline);
  const ordered = exercises.filter(fits).sort((a, b) => Number(own(b)) - Number(own(a)));
  const out: { figure: ArenaFigureId; exercise: LibraryExercise }[] = [];
  const seen = new Set<ArenaFigureId>();
  for (const exercise of ordered) {
    const figure = figureFor(exercise);
    if (!figure || seen.has(figure)) continue;
    seen.add(figure);
    out.push({ figure, exercise });
  }
  return out.sort((a, b) => SHOWCASE_ORDER.indexOf(a.figure) - SHOWCASE_ORDER.indexOf(b.figure)).slice(0, max);
}

/** Les figures qui se voient le mieux d'abord ; la piste (un simple tour) en dernier. */
const SHOWCASE_ORDER: readonly ArenaFigureId[] = ["serpentine", "eight", "circle", "diagonal", "lunge", "poles", "track"];
