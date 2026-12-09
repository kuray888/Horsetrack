import { t } from "@/i18n";

/**
 * Rappel du matin (1.4.0, Profil > Réglages, ÉTEINT par défaut) : « Comment
 * va … aujourd'hui ? » à 8 h, une fois par jour, qui ouvre l'Accueil et sa
 * question du jour. Jamais un reproche ni une série à tenir. Pur, testé.
 */
export const MORNING_CHECKIN_HOUR = 8;

export function morningCheckInContent(horseName: string): { title: string; body: string } {
  const name = horseName.trim() || t("ton cheval");
  return {
    title: t("Comment va {name} aujourd'hui ?", { name }),
    body: t("Un toucher pour le dire : Gin adapte sa séance du jour."),
  };
}
