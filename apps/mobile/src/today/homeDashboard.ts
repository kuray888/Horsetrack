import { HEALTH_APPOINTMENT_TYPES } from "@/lib/progress";

/**
 * Tableau de bord de l'Accueil (charte Indigo Lin) — logique pure, testée
 * (homeDashboard.test.ts) :
 * - jauge « Ta journée avec … » (ex-« Bien-être du jour », qui laissait croire
 *   à un état du cheval) : ce qui a été fait aujourd'hui pour le
 *   cheval, une part par catégorie ;
 * - les 7 jours de la semaine de la série ;
 * - les tuiles « Prochain soin » et « Dernière séance ».
 *
 * Jamais culpabilisante : une jauge vide n'est pas un échec, et un jour de
 * repos déclaré vaut autant qu'une séance.
 */

export type Category = "seance" | "soin" | "journal" | "repos" | "planning";

type SessionLike = {
  horseId: string | null;
  date: Date;
  completed: boolean;
  activityType: string;
  durationMinutes: number | null;
};
type AppointmentLike = { horseId: string | null; date: Date; type: string };
type JournalLike = { horseId: string | null; date: Date };

export type DashboardInput = {
  horseId: string;
  sessions: SessionLike[];
  appointments: AppointmentLike[];
  journal: JournalLike[];
  now: Date;
};

/** Parts de la jauge (en %, total 100) : bouger (séance OU repos déclaré),
 * prendre soin, écrire un souvenir, avoir quelque chose de prévu. */
export const WELLBEING_WEIGHTS = { activity: 40, attention: 30, planning: 30 } as const;
/* Une journée complète (100 %) se fait sans soin du jour : un soin n'a lieu
 * que toutes les quelques semaines. Soin ou souvenir comptent pour la même
 * part (« attention »), partagée à parts égales si les deux ont eu lieu. */

export type WellbeingPart = { category: Category; percent: number };
export type Wellbeing = { total: number; parts: WellbeingPart[] };

function dayStart(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function wellbeingToday({ horseId, sessions, appointments, journal, now }: DashboardInput): Wellbeing {
  const start = dayStart(now);
  const inWeek = new Date(start);
  inWeek.setDate(inWeek.getDate() + 8);

  const todaySessions = sessions.filter((s) => s.horseId === horseId && s.completed && sameDay(s.date, now));
  const worked = todaySessions.some((s) => s.activityType !== "repos");
  const rested = todaySessions.some((s) => s.activityType === "repos");
  const cared = appointments.some(
    (a) => a.horseId === horseId && HEALTH_APPOINTMENT_TYPES.has(a.type) && sameDay(a.date, now) && a.date.getTime() <= now.getTime()
  );
  const wrote = journal.some((j) => j.horseId === horseId && sameDay(j.date, now));
  // Prévu : une séance pas encore faite ou un rendez-vous, d'ici une semaine.
  const planned =
    sessions.some((s) => s.horseId === horseId && !s.completed && s.date >= start && s.date < inWeek) ||
    appointments.some((a) => a.horseId === horseId && a.date.getTime() > now.getTime() && a.date < inWeek);

  const parts: WellbeingPart[] = [];
  if (worked) parts.push({ category: "seance", percent: WELLBEING_WEIGHTS.activity });
  else if (rested) parts.push({ category: "repos", percent: WELLBEING_WEIGHTS.activity });
  if (cared && wrote) {
    parts.push({ category: "soin", percent: WELLBEING_WEIGHTS.attention / 2 });
    parts.push({ category: "journal", percent: WELLBEING_WEIGHTS.attention / 2 });
  } else if (cared) parts.push({ category: "soin", percent: WELLBEING_WEIGHTS.attention });
  else if (wrote) parts.push({ category: "journal", percent: WELLBEING_WEIGHTS.attention });
  if (planned) parts.push({ category: "planning", percent: WELLBEING_WEIGHTS.planning });
  return { total: parts.reduce((n, p) => n + p.percent, 0), parts };
}

export type WeekDayState = "active" | "rest" | "empty" | "future";

/** Les 7 jours de la semaine en cours (lundi en tête) : quelque chose de fait
 * pour le cheval, un repos déclaré, rien (encore), ou à venir. */
export function weekDays({ horseId, sessions, appointments, journal, now }: DashboardInput): WeekDayState[] {
  const today = dayStart(now);
  const monday = new Date(today);
  monday.setDate(monday.getDate() - ((today.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(monday);
    day.setDate(monday.getDate() + i);
    if (day > today) return "future";
    const done = sessions.filter((s) => s.horseId === horseId && s.completed && sameDay(s.date, day));
    const active =
      done.some((s) => s.activityType !== "repos") ||
      appointments.some((a) => a.horseId === horseId && HEALTH_APPOINTMENT_TYPES.has(a.type) && sameDay(a.date, day) && a.date <= now) ||
      journal.some((j) => j.horseId === horseId && sameDay(j.date, day));
    if (active) return "active";
    if (done.length > 0) return "rest";
    return "empty";
  });
}

/** Prochain soin (vétérinaire, maréchal, ostéo…) à partir d'aujourd'hui, et
 * dans combien de jours. */
export function nextCare<A extends AppointmentLike>({
  horseId,
  appointments,
  now,
}: {
  horseId: string;
  appointments: A[];
  now: Date;
}): { appointment: A; days: number } | null {
  const start = dayStart(now);
  const next = appointments
    .filter((a) => a.horseId === horseId && HEALTH_APPOINTMENT_TYPES.has(a.type) && a.date >= start)
    .sort((a, b) => a.date.getTime() - b.date.getTime())[0];
  if (!next) return null;
  const days = Math.round((dayStart(next.date).getTime() - start.getTime()) / 86_400_000);
  return { appointment: next, days };
}

/** Dernière séance faite (hors repos), jusqu'à maintenant. */
export function lastSession<S extends SessionLike>({ horseId, sessions, now }: { horseId: string; sessions: S[]; now: Date }): S | null {
  return (
    sessions
      .filter((s) => s.horseId === horseId && s.completed && s.activityType !== "repos" && s.date.getTime() <= now.getTime())
      .sort((a, b) => b.date.getTime() - a.date.getTime())[0] ?? null
  );
}
