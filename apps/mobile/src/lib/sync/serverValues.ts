import type { DocumentCategory, ExpenseCategory, Mood } from "@/agenda/store";
import type { ReminderOption } from "@/lib/notifications";
import type { SessionFeeling, SessionIntensity } from "@/sessions/store";
import type { Discipline } from "@/onboarding/store";

/**
 * Valeurs relues du serveur, ramenées à ce que CETTE version connaît. Une
 * version plus récente peut ajouter une catégorie, une humeur… : lue telle
 * quelle, elle faisait planter l'affichage (META[valeur] introuvable) — c'est
 * ce qui est arrivé à la 1.2.0 avec le rendez-vous « MASSEUR » (2026-11-19).
 * Chaque liste est un `Record` complet : le compilateur refuse d'oublier une
 * valeur connue. Pures, testées (serverValues.test.ts).
 */

function known<T extends string>(values: Record<T, true>, value: unknown): T | null {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(values, value) ? (value as T) : null;
}

const DOC_CATEGORIES: Record<DocumentCategory, true> = { facture: true, rapport: true, ordonnance: true, autre: true };
const EXPENSE_CATEGORIES: Record<ExpenseCategory, true> = {
  veto: true,
  marechal: true,
  dentiste: true,
  osteo: true,
  concours: true,
  pension: true,
  alimentation: true,
  complements: true,
  materiel: true,
  transport: true,
  coaching: true,
  autre: true,
};
const MOODS: Record<Mood, true> = { great: true, good: true, okay: true, hard: true };
const REMINDERS: Record<ReminderOption, true> = { none: true, "1h": true, "1d": true, "1w": true };
const INTENSITIES: Record<SessionIntensity, true> = { low: true, medium: true, high: true };
const FEELINGS: Record<SessionFeeling, true> = { GOOD: true, OK: true, HARD: true };
const DISCIPLINES: Record<Discipline, true> = {
  SHOW_JUMPING: true,
  HUNTER: true,
  DRESSAGE: true,
  EVENTING: true,
  WESTERN: true,
  ENDURANCE: true,
  ATTELAGE: true,
  LEISURE: true,
  ETHOLOGY: true,
};

const lower = (v: unknown) => (typeof v === "string" ? v.toLowerCase() : v);

export const docCategoryFromServer = (v: unknown): DocumentCategory => known(DOC_CATEGORIES, lower(v)) ?? "autre";
export const expenseCategoryFromServer = (v: unknown): ExpenseCategory => known(EXPENSE_CATEGORIES, lower(v)) ?? "autre";
export const moodFromServer = (v: unknown): Mood => known(MOODS, lower(v)) ?? "good";
export const reminderFromServer = (v: unknown): ReminderOption => known(REMINDERS, v) ?? "none";
// Casse indifférente : le schéma documente "LOW"/"MEDIUM"/"HIGH", l'app écrit en minuscules.
export const intensityFromServer = (v: unknown): SessionIntensity | null => known(INTENSITIES, lower(v));
export const feelingFromServer = (v: unknown): SessionFeeling | null => known(FEELINGS, typeof v === "string" ? v.toUpperCase() : v);
export const competitionDisciplineFromServer = (v: unknown): Discipline => known(DISCIPLINES, v) ?? "LEISURE";
