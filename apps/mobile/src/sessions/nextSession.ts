/**
 * « Planifier la prochaine » après une séance cochée (audit du 2026-11-29).
 *
 * Cocher une séance est le moment où l'on pense à la suivante : la
 * proposer à cet instant crée la raison de revenir (et le rappel qui va
 * avec) plutôt que d'attendre que l'utilisateur y pense seul. Logique pure,
 * testée (nextSession.test.ts).
 *
 * Règles :
 * - Rien à proposer si une séance est déjà prévue pour ce cheval
 *   (aujourd'hui ou plus tard) : on ne pousse pas à en ajouter une de trop.
 * - Date suggérée : l'écart habituel entre les séances faites de ce cheval
 *   (médiane des 8 derniers écarts), borné entre 1 et 7 jours ; 2 jours par
 *   défaut sans historique. Jamais dans le passé : au plus tôt demain.
 */

type SessionLike = { id: string; horseId: string | null; date: Date; completed: boolean };

const DAY_MS = 86_400_000;
export const DEFAULT_GAP_DAYS = 2;

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

/** Écart habituel (jours) entre les séances faites d'un cheval. */
export function usualGapDays(sessions: SessionLike[], horseId: string | null): number {
  const days = [
    ...new Set(
      sessions
        .filter((s) => s.completed && s.horseId === horseId)
        .map((s) => startOfDay(s.date).getTime())
    ),
  ]
    .sort((a, b) => b - a)
    .slice(0, 9);
  if (days.length < 3) return DEFAULT_GAP_DAYS;
  const gaps = days.slice(1).map((d, i) => Math.round((days[i] - d) / DAY_MS)).sort((a, b) => a - b);
  const median = gaps[Math.floor(gaps.length / 2)];
  return Math.min(7, Math.max(1, median));
}

/**
 * Date proposée pour la séance qui suit `done`, ou null si une séance est
 * déjà prévue pour ce cheval à partir d'aujourd'hui.
 */
export function suggestNextSession(done: SessionLike, sessions: SessionLike[], now: Date = new Date()): Date | null {
  const today = startOfDay(now);
  const alreadyPlanned = sessions.some(
    (s) => s.id !== done.id && !s.completed && s.horseId === done.horseId && startOfDay(s.date) >= today
  );
  if (alreadyPlanned) return null;
  const fromDone = addDays(startOfDay(done.date), usualGapDays(sessions, done.horseId));
  const tomorrow = addDays(today, 1);
  return fromDone < tomorrow ? tomorrow : fromDone;
}
