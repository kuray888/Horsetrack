/**
 * Séance « comme d'habitude » (1.4.0) : noter la séance du jour en 2
 * touchers (« + » puis ce raccourci), d'après la dernière séance faite du
 * cheval — type, libellé libre, durée, intensité. Rien sans séance faite :
 * on n'invente pas d'habitude. Logique pure, testée (usualSession.test.ts).
 */
type SessionLike = {
  horseId: string | null;
  activityType: string;
  customActivityLabel: string | null;
  date: Date;
  durationMinutes: number | null;
  intensity: string | null;
  completed: boolean;
};

export type UsualSession = Pick<SessionLike, "activityType" | "customActivityLabel" | "durationMinutes" | "intensity">;

export function usualSession(horseId: string, sessions: readonly SessionLike[], now: Date): UsualSession | null {
  const last = sessions
    .filter((s) => s.horseId === horseId && s.completed && s.activityType !== "repos" && s.date.getTime() <= now.getTime())
    .sort((a, b) => b.date.getTime() - a.date.getTime())[0];
  if (!last) return null;
  return { activityType: last.activityType, customActivityLabel: last.customActivityLabel, durationMinutes: last.durationMinutes, intensity: last.intensity };
}
