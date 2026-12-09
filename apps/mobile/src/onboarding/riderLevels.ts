import type { RiderLevel } from "@/onboarding/store";
import { t } from "@/i18n";

/** Les niveaux proposés, dans l'ordre, et ce qu'on sait déjà faire à chacun
 * (le coach choisit ses exercices avec : cf. coach/constraints.ts). Pur, testé. */
export const RIDER_LEVEL_STEPS: readonly RiderLevel[] = ["BEGINNER", "GALOP_1_4", "AMATEUR", "PRO"];

export function riderLevelHint(level: RiderLevel | null): string {
  switch (level) {
    case "BEGINNER":
      return t("Pas et trot, souvent avec un enseignant.");
    case "GALOP_1_4":
      return t("Les trois allures en club, premiers petits sauts.");
    case "GALOP_5_7":
    case "AMATEUR":
      return t("Seul aux trois allures, premières reprises ou parcours.");
    case "PRO":
      return t("Travail avancé et compétition régulière.");
    default:
      return "";
  }
}
