import { t } from "@/i18n";

/** Galop comparé au mois dernier, seulement quand il progresse : une baisse
 * (« Galop : -100 % » en début de mois, avant le premier galop) ferait
 * honte sans rien apprendre. */
export function canterComparison(pct: number | null): string | null {
  if (pct === null || pct <= 0) return null;
  return t("Galop : +{pct} % par rapport au mois dernier", { pct });
}
