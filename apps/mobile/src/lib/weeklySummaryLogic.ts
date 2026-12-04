import { t } from "@/i18n";

/**
 * Notification du dimanche 19 h (une par semaine, cf. scheduleWeeklySummary) :
 * depuis la 1.4.0, elle invite à planifier la semaine qui vient (écran
 * app/plan-week.tsx, qui reprend la semaine passée en un toucher). Jamais de
 * pourcentage ni de reproche : un repos compte, une semaine calme aussi.
 * `activeDays` : jours de la semaine avec une séance faite ou un repos.
 */
export function weeklySummaryMessage(horseName: string, activeDays: number): { title: string; body: string } {
  const title = t("Ta semaine avec {horseName}", { horseName });
  if (activeDays <= 0) return { title, body: t("Prépare la semaine de {horseName} en un toucher.", { horseName }) };
  const did = activeDays === 1 ? t("1 jour actif cette semaine.") : t("{n} jours actifs cette semaine.", { n: activeDays });
  return { title, body: `${did} ${t("Prépare la suivante en un toucher.")}` };
}

export function weeklySummaryUrl(horseId: string): string {
  return `/plan-week?horse=${encodeURIComponent(horseId)}`;
}
