import type { ProgramFocus } from "@/coach/program";
import { t } from "@/i18n";

/** Nom de l'axe d'un programme « progresser », dans une phrase (« progresser sur le plat »). */
export const FOCUS_LABEL = (f: ProgramFocus): string => ({ flat: t("le plat"), obstacles: t("les obstacles"), outdoor: t("l'extérieur"), groundwork: t("le travail à pied") })[f];


/** Titre d'un programme sans échéance, ou d'un bloc commencé. */
export function goalTitle(kind: "fitness" | "focus", focus: ProgramFocus | undefined, name: string): string {
  return kind === "fitness" ? t("Remise en forme de {name}", { name }) : t("Progresser : {focus}", { focus: FOCUS_LABEL(focus ?? "flat") });
}
