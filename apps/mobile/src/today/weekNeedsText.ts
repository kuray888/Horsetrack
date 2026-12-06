import { t } from "@/i18n";
import type { WeekMood, WeekNeed, WeekNeedsResult } from "@/today/weekNeeds";

/** Textes de « La semaine de {cheval} » (cf. weekNeeds.ts) : jamais de
 * pourcentage, jamais de reproche, aucun accord de genre sur le cheval. */

export type WeekNeedLine = { need: WeekNeed; filled: boolean; title: string; detail: string; action: string | null };

export function weekNeedLines(r: WeekNeedsResult): WeekNeedLine[] {
  const { days, target } = r.bouger;
  const bouger = days <= 1 ? t("{n} jour sur {target}", { n: days, target }) : t("{n} jours sur {target}", { n: days, target });

  const soigner = r.soigner.filled
    ? r.soigner.reason === "planned"
      ? t("Le prochain soin est prévu")
      : r.soigner.reason === "up_to_date"
        ? t("Ses échéances sont à jour")
        : t("Un soin noté cette semaine")
    : r.soigner.overdue
      ? t("Une échéance à reprogrammer")
      : t("Note ou prévois un soin");

  const moment = r.moment.filled
    ? r.moment.count <= 1
      ? t("Un souvenir cette semaine")
      : t("{n} souvenirs cette semaine", { n: r.moment.count })
    : t("Une photo ou quelques mots");

  return [
    { need: "bouger", filled: r.bouger.filled, title: t("Bouger"), detail: bouger, action: r.bouger.filled ? null : t("Noter") },
    { need: "soigner", filled: r.soigner.filled, title: t("Soigner"), detail: soigner, action: r.soigner.filled ? null : t("Ajouter") },
    { need: "moment", filled: r.moment.filled, title: t("Un moment à deux"), detail: moment, action: r.moment.filled ? null : t("Ajouter") },
  ];
}

export function weekMoodLine(mood: WeekMood, name: string, filledCount: number): string {
  if (mood === "rayonnant") return t("Semaine complète : {name} rayonne", { name });
  if (mood === "content") return t("{name} profite de sa semaine", { name });
  return filledCount === 0 ? t("La semaine commence pour {name}", { name }) : t("{name} est calme", { name });
}
