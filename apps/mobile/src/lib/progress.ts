import { t } from "@/i18n";

/**
 * Indicateurs de progression (série de semaines actives, bilan du mois) —
 * logique pure, testable sans runtime natif. Volontairement sobres : on
 * célèbre la régularité avec son cheval, sans mécanique de jeu culpabilisante
 * (pas de série « perdue » affichée en rouge).
 */

/** Rendez-vous pour lesquels un oubli a de vraies conséquences. */
export const HEALTH_APPOINTMENT_TYPES: ReadonlySet<string> = new Set([
  "veto",
  "osteo",
  "masseur",
  "marechal",
  "dentiste",
  "vaccination",
  "vermifuge",
  "traitement",
]);

type SessionLike = { horseId: string | null; date: Date; completed: boolean; durationMinutes: number | null };
type AppointmentLike = { horseId: string | null; date: Date; type: string };

const DAY_MS = 24 * 60 * 60 * 1000;

/** Lundi 00:00 de la semaine de `d` (convention de l'app : semaine du lundi). */
export function weekStart(d: Date): Date {
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
}

/** Règles de la série hebdomadaire, réunies ici pour s'ajuster facilement. */
export const STREAK_RULES = {
  /** Un fer porte-bonheur sauve une semaine vide isolée quand les N semaines
   * d'avant étaient toutes actives (N = 3 : au plus un fer toutes les 4
   * semaines, ≈ un par mois). Le même pour tous, gratuit ou Premium : on ne
   * paie jamais pour réparer une série. */
  activeWeeksBeforeJoker: 3,
} as const;

type JournalLikeForStreak = { horseId: string | null; date: Date };

/** Ce qui fait vivre la série : tout ce qu'on a fait POUR le cheval. */
export type StreakInput = {
  horseId: string;
  sessions: SessionLike[];
  /** Soins passés (véto, maréchal, vaccins…) : un cheval blessé mais soigné
   * garde sa série. Les concours et « autre » ne comptent pas. */
  appointments?: AppointmentLike[];
  /** Souvenirs du journal (note ou photo). */
  journal?: JournalLikeForStreak[];
  now?: Date;
};

export type StreakSummary = {
  /** Série en cours, en semaines (la semaine en cours ne la casse pas tant
   * qu'elle n'est pas finie). */
  current: number;
  /** Meilleure série, jamais perdue. */
  best: number;
  /** Fers porte-bonheur utilisés dans la série en cours. */
  jokersInCurrent: number;
  /** La semaine dernière était vide et un fer la sauve, mais seulement si
   * cette semaine compte : le moment de le dire, sans dramatiser. */
  jokerHolding: boolean;
};

function activeWeekKeys({ horseId, sessions, appointments = [], journal = [], now = new Date() }: StreakInput): Set<number> {
  const t = now.getTime();
  const weeks = new Set<number>();
  // Séance faite, repos déclaré compris (c'est une séance de type « repos »).
  for (const s of sessions) if (s.horseId === horseId && s.completed && s.date.getTime() <= t) weeks.add(weekStart(s.date).getTime());
  for (const a of appointments) {
    if (a.horseId === horseId && HEALTH_APPOINTMENT_TYPES.has(a.type) && a.date.getTime() <= t) weeks.add(weekStart(a.date).getTime());
  }
  for (const j of journal) if (j.horseId === horseId && j.date.getTime() <= t) weeks.add(weekStart(j.date).getTime());
  return weeks;
}

/**
 * Série de semaines consécutives où l'on a fait quelque chose pour ce cheval
 * (séance, repos, soin, souvenir). Une semaine vide isolée est sauvée par un
 * fer porte-bonheur si les semaines d'avant étaient actives (cf.
 * STREAK_RULES) et que la suivante l'est aussi (ou est la semaine en cours) ;
 * deux semaines vides de suite arrêtent la série.
 *
 * Le fer ne dépend QUE des semaines actives, jamais d'un fer déjà « utilisé » :
 * ajouter une donnée (séance ancienne, synchro d'un collaborateur) ne peut
 * qu'allonger une série, jamais la raccourcir — un badge débloqué le reste.
 * Calcul pur, sans rien stocker.
 */
export function streakSummary(input: StreakInput): StreakSummary {
  const now = input.now ?? new Date();
  const active = activeWeekKeys({ ...input, now });
  if (active.size === 0) return { current: 0, best: 0, jokersInCurrent: 0, jokerHolding: false };
  // Semaines (lundis) de la plus ancienne active à la semaine en cours. On
  // recalcule le lundi à chaque pas : un pas brut de 7 jours se décale aux
  // changements d'heure.
  const first = Math.min(...active);
  const weeks: number[] = [];
  for (let w = weekStart(now).getTime(); w >= first; w = weekStart(new Date(w - 3 * DAY_MS)).getTime()) weeks.push(w);
  weeks.reverse();
  const last = weeks.length - 1;
  const isActive = weeks.map((w) => active.has(w));
  const n = STREAK_RULES.activeWeeksBeforeJoker;
  const saved = weeks.map((_, i) => {
    if (isActive[i] || i === last || i < n) return false;
    for (let k = 1; k <= n; k++) if (!isActive[i - k]) return false;
    return isActive[i + 1] || i + 1 === last;
  });

  let run = 0;
  let jokers = 0;
  let best = 0;
  for (let i = 0; i < last; i++) {
    if (isActive[i] || saved[i]) {
      run++;
      if (saved[i]) jokers++;
      if (isActive[i]) best = Math.max(best, run);
    } else {
      run = 0;
      jokers = 0;
    }
  }
  // Semaine en cours : elle compte si elle est active, et ne casse rien sinon.
  if (isActive[last]) {
    run++;
    best = Math.max(best, run);
  }
  const jokerHolding = run > 0 && !isActive[last] && last > 0 && saved[last - 1];
  return { current: run, best, jokersInCurrent: run > 0 ? jokers : 0, jokerHolding };
}

/** Série en cours (cf. streakSummary). */
export function weeklyStreak(
  sessions: SessionLike[],
  horseId: string,
  now: Date = new Date(),
  extra: Pick<StreakInput, "appointments" | "journal"> = {}
): number {
  return streakSummary({ horseId, sessions, now, ...extra }).current;
}

export type MonthlyRecap = {
  /** 0 = janvier. */
  month: number;
  year: number;
  sessionsDone: number;
  totalMinutes: number;
  competitions: number;
  healthCare: number;
};

/** Bilan du mois PRÉCÉDENT celui de `now`, pour ce cheval. */
export function previousMonthRecap(
  sessions: SessionLike[],
  appointments: AppointmentLike[],
  horseId: string,
  now: Date = new Date()
): MonthlyRecap {
  const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const end = new Date(now.getFullYear(), now.getMonth(), 1);
  const inMonth = (d: Date) => d.getTime() >= start.getTime() && d.getTime() < end.getTime();

  const done = sessions.filter((s) => s.horseId === horseId && s.completed && inMonth(s.date));
  const appts = appointments.filter((a) => a.horseId === horseId && inMonth(a.date));
  return {
    month: start.getMonth(),
    year: start.getFullYear(),
    sessionsDone: done.length,
    totalMinutes: done.reduce((sum, s) => sum + (s.durationMinutes ?? 0), 0),
    competitions: appts.filter((a) => a.type === "concours").length,
    healthCare: appts.filter((a) => HEALTH_APPOINTMENT_TYPES.has(a.type)).length,
  };
}

/** Le bilan vaut-il d'être montré ? Premiers jours du mois seulement, et
 * seulement s'il y a quelque chose à raconter. */
export function shouldShowMonthlyRecap(recap: MonthlyRecap, now: Date = new Date()): boolean {
  return now.getDate() <= 7 && recap.sessionsDone + recap.competitions + recap.healthCare > 0;
}

const MONTH_NAMES = [
  t("Janvier"), t("Février"), t("Mars"), t("Avril"), t("Mai"), t("Juin"),
  t("Juillet"), t("Août"), t("Septembre"), t("Octobre"), t("Novembre"), t("Décembre"),
];

export function monthName(month: number): string {
  return MONTH_NAMES[month] ?? "";
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n > 1 ? many : one}`;
}

/** Lignes du bilan, sans les compteurs à zéro. */
export function recapLines(recap: MonthlyRecap): string[] {
  const lines: string[] = [];
  if (recap.sessionsDone > 0) {
    const hours = Math.floor(recap.totalMinutes / 60);
    const mins = recap.totalMinutes % 60;
    const duration =
      recap.totalMinutes > 0 ? ` (${hours > 0 ? t("{hours} h{v}", { hours: hours, v: mins > 0 ? ` ${mins}` : "" }) : t("{mins} min", { mins: mins })})` : "";
    lines.push(`${plural(recap.sessionsDone, t("séance"), t("séances"))}${duration}`);
  }
  if (recap.competitions > 0) lines.push(plural(recap.competitions, "concours", "concours"));
  if (recap.healthCare > 0) lines.push(plural(recap.healthCare, t("soin suivi"), t("soins suivis")));
  return lines;
}

/** Texte à partager (messagerie, réseaux). */
export function recapShareText(recap: MonthlyRecap, horseName: string, downloadUrl: string | null): string {
  const lines = recapLines(recap).map((l) => `• ${l}`);
  return [
    t("{monthName} avec {horseName} 🐴", { monthName: monthName(recap.month), horseName: horseName }),
    ...lines,
    "",
    downloadUrl ? t("Suivi avec Horsetrack : {downloadUrl}", { downloadUrl: downloadUrl }) : t("Suivi avec Horsetrack"),
  ].join("\n");
}

/** Séances de la semaine (lundi → dimanche) qui contient `date`, pour un
 * cheval : combien sont faites, sur combien au total. */
export function weekProgress(
  sessions: SessionLike[],
  horseId: string | null,
  date: Date
): { done: number; total: number } {
  const start = weekStart(date).getTime();
  const end = start + 7 * DAY_MS;
  const week = sessions.filter((s) => s.horseId === horseId && s.date.getTime() >= start && s.date.getTime() < end);
  return { done: week.filter((s) => s.completed).length, total: week.length };
}

/** Message affiché juste après avoir coché une séance. La semaine bouclée
 * (tout ce qui était prévu est fait, au moins deux séances) se fête ; le
 * reste du temps, on donne simplement où on en est. */
export function sessionDoneMessage({ done, total }: { done: number; total: number }): {
  text: string;
  weekComplete: boolean;
} {
  if (total >= 2 && done === total) {
    return { text: t("Semaine bouclée : {done} séances sur {total}, bravo !", { done: done, total: total }), weekComplete: true };
  }
  if (total >= 2) {
    return { text: t("Séance faite · {done}/{total} cette semaine.", { done: done, total: total }), weekComplete: false };
  }
  return { text: t("Séance faite."), weekComplete: false };
}
