import { t } from "@/i18n";

/**
 * « Ton année avec {cheval} est prête » — UNE notification par an (Wrapped,
 * 1.3.2). Logique pure, testée ; la programmation vit dans
 * lib/notifications.ts (scheduleWrappedReminder).
 *
 * Règles (cf. tableau des relances de CLAUDE.md) :
 * - seulement si les notifications sont déjà autorisées, jamais de demande ;
 * - le 2 décembre à 18 h (le 1er, le bilan du mois part déjà à 10 h), ou le
 *   lendemain à 18 h si l'app est ouverte plus tard dans la saison ;
 * - jamais après le 10 janvier, jamais le 1er janvier (bilan du mois) ;
 * - annulée dès que le Wrapped de l'année a été ouvert.
 */

/** Année du Wrapped que la notification annoncerait à cette date. */
export function wrappedSeasonYear(now: Date): number {
  return now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
}

export function wrappedReminderTrigger(now: Date): Date | null {
  const year = wrappedSeasonYear(now);
  const start = new Date(year, 11, 2, 18, 0, 0, 0);
  const last = new Date(year + 1, 0, 10, 18, 0, 0, 0);
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 18, 0, 0, 0);
  let trigger = tomorrow.getTime() > start.getTime() ? tomorrow : start;
  // Le 1er janvier appartient au bilan du mois.
  if (trigger.getMonth() === 0 && trigger.getDate() === 1) trigger = new Date(year + 1, 0, 2, 18, 0, 0, 0);
  return trigger.getTime() > last.getTime() ? null : trigger;
}

export function wrappedReminderMessage(year: number, horseName: string): { title: string; body: string } {
  return {
    title: t("Ton année {year} avec {horseName} est prête", { year, horseName }),
    body: t("Séances, kilomètres, plus longue série et photo de l'année, en story à partager."),
  };
}

export function wrappedUrl(horseId: string, year: number): string {
  // Identifiant tel quel (uuid) : le routeur des notifications n'accepte que
  // des caractères de route (cf. lib/notificationLinks.ts isInternalRoute).
  return `/wrapped?id=${horseId}&year=${year}`;
}
