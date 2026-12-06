import { t } from "@/i18n";

/**
 * Notification du dimanche 19 h (une par semaine, cf. scheduleWeeklySummary) :
 * depuis la 1.4.0, elle invite à planifier la semaine qui vient (écran
 * app/plan-week.tsx, qui reprend la semaine passée en un toucher). Jamais de
 * pourcentage ni de reproche : un repos compte, une semaine calme aussi.
 * `activeDays` : jours de la semaine avec une séance faite ou un repos.
 */
export type WeekHighlight = { label: string; count: number };

/** Activité la plus régulière de la semaine (2 séances faites au moins, hors
 * repos) : « Belle régularité : 3 séances de plat ». Un sigle (CSO) garde
 * ses majuscules. Dit dans la notification du dimanche, jamais une de plus. */
export function weekHighlight(
  sessions: readonly { activityType: string; customActivityLabel: string | null; label: string; completed: boolean }[]
): WeekHighlight | null {
  const counts = new Map<string, WeekHighlight>();
  for (const s of sessions) {
    if (!s.completed || s.activityType === "repos") continue;
    const raw = s.customActivityLabel || s.label;
    const label = raw === raw.toUpperCase() ? raw : raw.toLowerCase();
    const prev = counts.get(label) ?? { label, count: 0 };
    prev.count++;
    counts.set(label, prev);
  }
  const best = [...counts.values()].sort((a, b) => b.count - a.count)[0];
  return best && best.count >= 2 ? best : null;
}

export function weeklySummaryMessage(horseName: string, activeDays: number, highlight: WeekHighlight | null = null): { title: string; body: string } {
  const title = t("Ta semaine avec {horseName}", { horseName });
  if (activeDays <= 0) return { title, body: t("Prépare la semaine de {horseName} en un toucher.", { horseName }) };
  const did = highlight
    ? t("Belle régularité : {n} séances de {label} cette semaine.", { n: highlight.count, label: highlight.label })
    : activeDays === 1
      ? t("1 jour actif cette semaine.")
      : t("{n} jours actifs cette semaine.", { n: activeDays });
  return { title, body: `${did} ${t("Prépare la suivante en un toucher.")}` };
}

export function weeklySummaryUrl(horseId: string): string {
  return `/plan-week?horse=${encodeURIComponent(horseId)}`;
}
