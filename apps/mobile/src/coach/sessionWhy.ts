import type { ProgramFocus, ProgramPhase } from "@/coach/program";
import { FOCUS_LABEL } from "@/coach/programFocus";
import { SKILL_LABEL, type Skill } from "@/coach/exerciseSkills";
import type { SessionType } from "@/lib/sessionContent";
import { t } from "@/i18n";

/**
 * « Pourquoi cette séance » (audit du 2026-12-13) : une ligne tirée de ce que
 * le programme sait déjà (reprise de la semaine 1, récupération, cœur de la
 * semaine, phase), sans IA et sans rien inventer. Pur, testé.
 */
export function sessionWhy(o: {
  type: SessionType;
  retest?: boolean;
  /** La 1re séance de sa semaine : celle qui sert l'axe. */
  firstOfWeek: boolean;
  phase: Pick<ProgramPhase, "id" | "goal">;
  focus?: ProgramFocus;
  skill?: Skill;
}): string {
  if (o.retest) return t("Même séance qu'en semaine 1 : pour voir le chemin parcouru.");
  if (o.type === "RECUPERATION") return t("Récupération : le corps assimile le travail des jours d'avant.");
  if (o.phase.id === "breath") return t("Semaine de souffle : plus courte, pour que le travail se fixe.");
  if (o.firstOfWeek && o.skill) return t("Le cœur de la semaine : {skill}, ce que tu as choisi de travailler.", { skill: SKILL_LABEL[o.skill]() });
  if (o.firstOfWeek && o.focus) return t("Le cœur de la semaine : {focus}, l'axe du programme.", { focus: FOCUS_LABEL(o.focus) });
  if (o.type === "TRAVAIL_A_PIED") return t("Travail à pied : la confiance et l'écoute, sans charge sur le dos.");
  return o.phase.goal;
}
