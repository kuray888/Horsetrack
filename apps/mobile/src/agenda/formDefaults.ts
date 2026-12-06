import type { AppointmentType } from "@/agenda/store";
import { applyNextDueShortcut, nextDueShortcuts } from "@/agenda/nextDue";
import { t } from "@/i18n";

/**
 * Valeurs proposées dans les formulaires de création (maquette de création
 * Indigo Lin) : un titre déjà rempli et des raccourcis de date, pour ajouter
 * en deux touchers. Logique pure, testée (formDefaults.test.ts). Rien n'est
 * imposé : tout reste modifiable, et le sélecteur de date reste là.
 */

/** Titre proposé pour un type de rendez-vous (vide quand il n'y en a pas de naturel). */
export function defaultAppointmentTitle(type: AppointmentType): string {
  switch (type) {
    case "veto":
      return t("Visite du vétérinaire");
    case "osteo":
      return t("Séance d'ostéo");
    case "masseur":
      return t("Séance de massage");
    case "marechal":
      return t("Ferrure");
    case "dentiste":
      return t("Dentiste");
    case "vaccination":
      return t("Vaccin annuel");
    case "vermifuge":
      return t("Vermifuge");
    case "traitement":
      return t("Traitement");
    default:
      return "";
  }
}

/**
 * Change le type et suit le titre : il est remplacé seulement s'il est vide ou
 * s'il est encore celui proposé pour l'ancien type. Un titre saisi à la main
 * n'est jamais écrasé.
 */
export function withAppointmentType<F extends { type: AppointmentType; title: string }>(form: F, type: AppointmentType): F {
  const wasDefault = form.title.trim() === "" || form.title === defaultAppointmentTitle(form.type);
  return { ...form, type, title: wasDefault ? defaultAppointmentTitle(type) : form.title };
}

/**
 * Formulaire d'un soin NOTÉ (« + » > Soin, rangé dans « Enregistrer » ;
 * « Noter : Soigner » de « La semaine de … ») : c'est un fait, daté
 * d'aujourd'hui par défaut — le bouton disait sinon « Choisis une date pour
 * continuer » (1.4.0). Sans rappel tant que la date n'est pas à venir :
 * « 1 jour avant » un soin d'aujourd'hui ne partirait jamais. Le rappel
 * proposé est gardé de côté (`autoReminder`) et revient si la date passe
 * dans le futur (cf. withAppointmentDate). Une date déjà posée (scan,
 * réouverture) est gardée avec son rappel. Un rendez-vous À VENIR, lui, garde
 * sa date à choisir.
 */
export function recordedCareForm<
  F extends { type: AppointmentType; title: string; date: Date | null; reminder: R; autoReminder: R | null },
  R extends string = F["reminder"],
>(form: F, now: Date): F {
  const typed = withAppointmentType(form, "veto");
  if (form.date) return typed;
  return { ...typed, date: startOfDay(now), reminder: "none" as R, autoReminder: form.reminder };
}

/**
 * Change la date d'un rendez-vous. Tant que le rappel n'a pas été choisi à
 * la main (`autoReminder` posé), il suit la date : aucun pour aujourd'hui ou
 * avant, celui proposé d'origine pour une date à venir.
 */
export function withAppointmentDate<F extends { date: Date | null; reminder: R; autoReminder: R | null }, R extends string = F["reminder"]>(
  form: F,
  date: Date,
  now: Date
): F {
  if (form.autoReminder == null) return { ...form, date };
  const future = startOfDay(date).getTime() > startOfDay(now).getTime();
  return { ...form, date, reminder: future ? form.autoReminder : ("none" as R) };
}

export type DateChoice = { label: string; date: Date };

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** « Aujourd'hui », « Demain » et, selon le soin, le rythme d'usage (« Dans 6 sem. »). */
export function appointmentDateChoices(type: AppointmentType, now: Date): DateChoice[] {
  const today = startOfDay(now);
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const choices: DateChoice[] = [
    { label: t("Aujourd'hui"), date: today },
    { label: t("Demain"), date: tomorrow },
  ];
  const first = nextDueShortcuts(type)[0];
  if (first) choices.push({ label: t("Dans {v}", { v: first.label }), date: applyNextDueShortcut(today, first) });
  return choices;
}

/** « Aujourd'hui » et « Hier » pour une chose déjà faite (dépense, séance, soin). */
export function pastDateChoices(now: Date): DateChoice[] {
  const today = startOfDay(now);
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  return [
    { label: t("Aujourd'hui"), date: today },
    { label: t("Hier"), date: yesterday },
  ];
}

/** Ce qui manque pour enregistrer un rendez-vous, dit en une phrase (jamais un bouton grisé sans raison). */
export function appointmentMissingHint(form: { title: string; date: Date | null }): string | null {
  if (!form.title.trim()) return t("Écris un titre pour continuer");
  if (!form.date) return t("Choisis une date pour continuer");
  return null;
}

export function expenseMissingHint(form: { amount: string }, parsedAmount: number): string | null {
  if (!form.amount.trim() || !(parsedAmount > 0)) return t("Saisis un montant pour continuer");
  return null;
}

/** Une séance peut être faite (hier, aujourd'hui) ou prévue (demain). */
export function sessionDateChoices(now: Date): DateChoice[] {
  const [today, yesterday] = pastDateChoices(now);
  const tomorrow = new Date(today.date);
  tomorrow.setDate(today.date.getDate() + 1);
  return [yesterday, today, { label: t("Demain"), date: tomorrow }];
}
