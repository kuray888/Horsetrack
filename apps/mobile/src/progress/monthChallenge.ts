import { HEALTH_APPOINTMENT_TYPES } from "@/lib/progress";

/**
 * Défi du mois : « jours actifs » avec le cheval, repos compris. Logique pure,
 * testée (monthChallenge.test.ts). Un jour compte s'il y a une séance faite,
 * un repos déclaré, un soin ou un souvenir ; le repos vaut autant qu'une
 * séance. Aucun échec : le défi se remplit, il ne se perd jamais.
 *
 * Trois paliers dans le mois (1.4.0, effet « goal gradient ») : bronze à 4
 * jours, argent à 8, or à 12. Le premier est vite atteint, la cible affichée
 * est toujours le palier suivant (la fin est en vue), et un palier atteint
 * enchaîne aussitôt sur le prochain. Un palier atteint reste acquis.
 */
export const MONTH_CHALLENGE_TIERS = [4, 8, 12] as const;
/** Palier « historique » du défi (8 jours), gardé pour les textes existants. */
export const MONTH_CHALLENGE_TARGET = 8;

type SessionLike = { horseId: string | null; date: Date; completed: boolean; activityType: string };
type AppointmentLike = { horseId: string | null; date: Date; type: string };
type JournalLike = { horseId: string | null; date: Date };

export type MonthDayState = "active" | "rest" | "empty" | "future";

export type MonthChallenge = {
  /** Un état par jour du mois (index 0 = le 1er). */
  days: MonthDayState[];
  /** Jours avec quelque chose de fait ou un repos déclaré. */
  count: number;
  /** Cible affichée : le prochain palier (ou le dernier, une fois tous atteints). */
  target: number;
  /** Paliers atteints : 0 (aucun), 1 bronze, 2 argent, 3 or. */
  tier: number;
  /** Jours qu'il reste à faire pour le prochain palier (0 une fois l'or atteint). */
  remaining: number;
  /** Les trois paliers atteints. */
  done: boolean;
  /** Jours restants dans le mois, aujourd'hui compris. */
  daysLeft: number;
};

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function monthChallenge({
  horseId,
  sessions,
  appointments,
  journal,
  now,
}: {
  horseId: string;
  sessions: SessionLike[];
  appointments: AppointmentLike[];
  journal: JournalLike[];
  now: Date;
}): MonthChallenge {
  const total = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const today = now.getDate();
  const days: MonthDayState[] = Array.from({ length: total }, (_, i) => {
    const day = new Date(now.getFullYear(), now.getMonth(), i + 1);
    if (i + 1 > today) return "future";
    const done = sessions.filter((s) => s.horseId === horseId && s.completed && sameDay(s.date, day));
    const active =
      done.some((s) => s.activityType !== "repos") ||
      appointments.some((a) => a.horseId === horseId && HEALTH_APPOINTMENT_TYPES.has(a.type) && sameDay(a.date, day) && a.date <= now) ||
      journal.some((j) => j.horseId === horseId && sameDay(j.date, day));
    if (active) return "active";
    return done.length > 0 ? "rest" : "empty";
  });
  const count = days.filter((d) => d === "active" || d === "rest").length;
  const tier = MONTH_CHALLENGE_TIERS.filter((n) => count >= n).length;
  const top = MONTH_CHALLENGE_TIERS[MONTH_CHALLENGE_TIERS.length - 1];
  const target = MONTH_CHALLENGE_TIERS[tier] ?? top;
  return {
    days,
    count,
    target,
    tier,
    remaining: Math.max(0, target - count),
    done: tier === MONTH_CHALLENGE_TIERS.length,
    daysLeft: total - today + 1,
  };
}
