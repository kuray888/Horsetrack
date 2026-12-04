import { isDueCovered } from "@/agenda/upcoming";
import { HEALTH_APPOINTMENT_TYPES, weekStart } from "@/lib/progress";
import type { HorseWorkload } from "@/onboarding/store";

/**
 * « La semaine de {cheval} » (1.4.0) — remplace la jauge « Ta journée avec … »
 * (retirée en 1.3.2) et la carte du cheval vivant. Logique pure, testée
 * (weekNeeds.test.ts).
 *
 * Trois besoins concrets, du lundi au dimanche, SANS pourcentage :
 * - Bouger : jours avec une séance faite, repos compris, jusqu'à l'objectif
 *   de la semaine réglé par l'utilisateur (par défaut : la charge de travail
 *   du cheval, sinon 3). Des jours distincts : trois saisies le lundi ne
 *   remplissent pas la semaine.
 * - Soigner : un soin fait cette semaine, ou un soin prévu, ou des échéances
 *   connues à jour — et rien d'en retard (sauf soin fait cette semaine). Un
 *   cheval sans aucun soin connu n'est pas « soigné » d'office.
 * - Un moment à deux : un souvenir du journal (texte ou photo) cette semaine.
 *
 * Rien ne baisse pendant la semaine : un besoin rempli reste rempli jusqu'au
 * dimanche soir (verrou `latched`, gardé par l'appelant pour la semaine).
 * Le cheval : calme (0-1 besoin), content (2), rayonnant (3). Jamais triste,
 * jamais « il t'attend ».
 */

export type WeekNeed = "bouger" | "soigner" | "moment";
export const WEEK_NEEDS: readonly WeekNeed[] = ["bouger", "soigner", "moment"];

export type WeekMood = "calme" | "content" | "rayonnant";

type SessionLike = { horseId: string | null; date: Date; completed: boolean; activityType: string };
type AppointmentLike = { id: string; horseId: string | null; date: Date; type: string; nextDueDate?: Date | null };
type JournalLike = { horseId: string | null; date: Date };

export type WeekNeedsInput = {
  horseId: string;
  sessions: readonly SessionLike[];
  appointments: readonly AppointmentLike[];
  journal: readonly JournalLike[];
  now: Date;
  /** Jours de mouvement visés dans la semaine (1 à 7). */
  target: number;
  /** Besoins déjà remplis plus tôt dans la même semaine. */
  latched?: ReadonlySet<WeekNeed>;
};

export type SoignerReason = "done" | "planned" | "up_to_date";

export type WeekNeedsResult = {
  weekKey: string;
  bouger: { filled: boolean; days: number; target: number };
  soigner: { filled: boolean; reason: SoignerReason | null; overdue: boolean };
  moment: { filled: boolean; count: number };
  filledCount: number;
  /** Besoins remplis maintenant, absents du verrou : à verrouiller. */
  newlyFilled: WeekNeed[];
  mood: WeekMood;
  complete: boolean;
};

export const MIN_WEEKLY_TARGET = 1;
export const MAX_WEEKLY_TARGET = 7;

/** Objectif par défaut tiré de la charge de travail du cheval. Un cheval au
 * repos a quand même besoin de bouger (paddock, marcheur, repos déclaré). */
export function defaultWeeklyTarget(workload: HorseWorkload | null | undefined): number {
  switch (workload) {
    case "NONE":
    case "ONE_TO_TWO":
      return 2;
    case "FIVE_TO_SIX":
    case "DAILY":
      return 5;
    default:
      return 3;
  }
}

export function clampWeeklyTarget(n: number): number {
  if (!Number.isFinite(n)) return 3;
  return Math.min(MAX_WEEKLY_TARGET, Math.max(MIN_WEEKLY_TARGET, Math.round(n)));
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Clé de la semaine : le lundi, « AAAA-MM-JJ » en heure locale. */
export function weekKey(d: Date): string {
  const m = weekStart(d);
  return `${m.getFullYear()}-${pad(m.getMonth() + 1)}-${pad(m.getDate())}`;
}

const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

export function weekNeeds(input: WeekNeedsInput): WeekNeedsResult {
  const { horseId, now } = input;
  const target = clampWeeklyTarget(input.target);
  const latched = input.latched ?? new Set<WeekNeed>();
  const monday = weekStart(now).getTime();
  const nowMs = now.getTime();
  const today = dayStart(now);
  const inWeek = (d: Date) => d.getTime() >= monday && d.getTime() <= nowMs;

  // Bouger : jours distincts avec une séance faite (repos compris).
  const days = new Set<number>();
  for (const s of input.sessions) {
    if (s.horseId === horseId && s.completed && inWeek(s.date)) days.add(dayStart(s.date));
  }
  const bougerNow = days.size >= target;

  // Soigner.
  const care = input.appointments.filter((a) => a.horseId === horseId && HEALTH_APPOINTMENT_TYPES.has(a.type));
  const done = care.some((a) => inWeek(a.date));
  const planned = care.some((a) => a.date.getTime() > nowMs);
  const overdue = care.some((a) => !!a.nextDueDate && dayStart(a.nextDueDate) < today && !isDueCovered(a, care));
  const tracked = care.some((a) => !!a.nextDueDate && dayStart(a.nextDueDate) >= today && !isDueCovered(a, care));
  const reasonNow: SoignerReason | null = done ? "done" : overdue ? null : planned ? "planned" : tracked ? "up_to_date" : null;

  // Un moment à deux.
  const momentCount = input.journal.filter((j) => j.horseId === horseId && inWeek(j.date)).length;

  const nowFilled: Record<WeekNeed, boolean> = { bouger: bougerNow, soigner: reasonNow !== null, moment: momentCount > 0 };
  const filled = (n: WeekNeed) => nowFilled[n] || latched.has(n);
  const filledCount = WEEK_NEEDS.filter(filled).length;

  return {
    weekKey: weekKey(now),
    bouger: { filled: filled("bouger"), days: days.size, target },
    soigner: { filled: filled("soigner"), reason: reasonNow, overdue },
    moment: { filled: filled("moment"), count: momentCount },
    filledCount,
    newlyFilled: WEEK_NEEDS.filter((n) => nowFilled[n] && !latched.has(n)),
    mood: filledCount >= 3 ? "rayonnant" : filledCount === 2 ? "content" : "calme",
    complete: filledCount === 3,
  };
}
