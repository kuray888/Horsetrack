import { colors } from "@/theme/colors";
import { t } from "@/i18n";

/**
 * Tampons « Semaine complète » du Carnet de vie (cf. today/weekNeedsState.ts,
 * completedWeeks) : une semaine aux 3 besoins remplis devient une entrée,
 * datée du dimanche soir, donc visible à partir du lundi. Acquis pour de
 * bon, avec l'objectif sous lequel il a été gagné.
 */
export type WeekStampEntry = {
  id: string;
  date: Date;
  icon: "star-four-points";
  iconColor: string;
  title: string;
  subtitle: string;
};

export function weekStampEntries(stamps: readonly { weekKey: string; target: number }[], upTo: Date): WeekStampEntry[] {
  const out: WeekStampEntry[] = [];
  for (const { weekKey, target } of stamps) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(weekKey);
    if (!m) continue;
    const sunday = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + 6, 23, 59);
    if (sunday.getTime() > upTo.getTime()) continue;
    out.push({
      id: `week-${weekKey}`,
      date: sunday,
      icon: "star-four-points",
      iconColor: colors.accent,
      title: t("Semaine complète"),
      subtitle:
        target === 1
          ? t("Bouger 1 jour, soigner, un moment à deux")
          : t("Bouger {n} jours, soigner, un moment à deux", { n: target }),
    });
  }
  return out;
}
