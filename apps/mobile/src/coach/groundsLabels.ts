import { t } from "@/i18n";
import type { ArenaSize, Kit, Place } from "@/coach/availability";

/** Libellés du terrain et du matériel, les mêmes dans « Créer son programme »
 * et dans « Ton terrain et ton matériel » de la semaine. */
export const PLACE_LABEL: Record<Place, () => string> = {
  arena: () => t("Carrière"),
  indoor: () => t("Manège"),
  trails: () => t("Extérieur"),
  roundPen: () => t("Rond de longe"),
  field: () => t("Pré"),
};

export const ARENA_SIZE_LABEL: Record<ArenaSize, () => string> = {
  "20x40": () => t("20 × 40 m"),
  "20x60": () => t("20 × 60 m"),
  larger: () => t("Plus grand"),
};

export const KIT_LABEL: Record<Kit, () => string> = {
  poles: () => t("Barres au sol"),
  cavaletti: () => t("Cavalettis"),
  jumps: () => t("Obstacles"),
};
