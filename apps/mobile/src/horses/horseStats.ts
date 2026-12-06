/**
 * Chiffres clés de la fiche du cheval (charte Indigo Lin) : séances faites,
 * temps en selle, semaines d'affilée, poids. Logique pure, testée.
 * Des faits réels uniquement : une séance non cochée ne compte pas.
 */
type SessionLike = { horseId: string | null; completed: boolean; durationMinutes: number | null; activityType: string };

export type HorseStats = { sessions: number; minutes: number; streakWeeks: number; weightKg: number | null };

export function horseStats({
  horseId,
  sessions,
  streakWeeks,
  weightKg,
}: {
  horseId: string;
  sessions: SessionLike[];
  streakWeeks: number;
  weightKg: number | null | undefined;
}): HorseStats {
  const done = sessions.filter((s) => s.horseId === horseId && s.completed && s.activityType !== "repos");
  return {
    sessions: done.length,
    minutes: done.reduce((n, s) => n + (s.durationMinutes ?? 0), 0),
    streakWeeks,
    weightKg: weightKg ? weightKg : null,
  };
}
