import type { ProgramFocus } from "@/coach/program";
import { t } from "@/i18n";

/** Nom de l'axe d'un programme « progresser », dans une phrase (« progresser sur le plat »). */
export const FOCUS_LABEL = (f: ProgramFocus): string => ({ flat: t("le plat"), obstacles: t("les obstacles"), outdoor: t("l'extérieur") })[f];

