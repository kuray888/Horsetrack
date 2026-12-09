import type { Discipline } from "@/onboarding/store";
import { t } from "@/i18n";

/**
 * Questions proposées sous le champ de l'écran Coach (1.4.0) : une sur son
 * carnet (ce que Gin lit déjà), une de saison, une de sa discipline, une
 * générale. Jamais une question qui appellerait un diagnostic. Pur, testé.
 */
function season(d: Date): "winter" | "spring" | "summer" | "autumn" {
  const m = d.getMonth();
  return m <= 1 || m === 11 ? "winter" : m <= 4 ? "spring" : m <= 7 ? "summer" : "autumn";
}

const SEASON = {
  winter: () => t("Comment adapter ses séances quand il fait froid ou que le sol gèle ?"),
  spring: () => t("Comment reprendre en douceur au printemps, avec l'herbe qui repousse ?"),
  summer: () => t("Comment travailler par forte chaleur sans le fatiguer ?"),
  autumn: () => t("Comment préparer l'hiver : foin, couverture, terrain ?"),
};

const DISCIPLINE: Partial<Record<Discipline, () => string>> = {
  SHOW_JUMPING: () => t("Quel écart entre deux barres au sol au trot ?"),
  HUNTER: () => t("Quel écart entre deux barres au sol au trot ?"),
  EVENTING: () => t("Comment répartir le dressage, le saut et l'extérieur dans la semaine ?"),
  DRESSAGE: () => t("Comment améliorer son incurvation ?"),
  ENDURANCE: () => t("Comment augmenter peu à peu la distance des sorties ?"),
  ETHOLOGY: () => t("Quel exercice à pied pour gagner sa confiance ?"),
};

export function suggestedQuestions(now: Date, discipline: Discipline | null | undefined): string[] {
  return [
    t("C'est quand le prochain vermifuge ?"),
    SEASON[season(now)](),
    (discipline && DISCIPLINE[discipline]?.()) ?? t("Quel exercice pour le rendre plus souple ?"),
    t("Combien j'ai dépensé en maréchal cette année ?"),
  ];
}
