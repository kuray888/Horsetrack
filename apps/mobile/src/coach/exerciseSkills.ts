import type { ProgramFocus } from "@/coach/program";
import { t } from "@/i18n";

/**
 * Ce que travaille chaque exercice du corps de séance (décision du
 * 2026-12-12) : la réponse à « Tu veux travailler quoi ? » d'un programme
 * « progresser ». Le programme choisit alors d'abord les exercices de cette
 * compétence (coach/suggestion.ts, composeExercises), sans jamais sortir des
 * règles de sécurité, du niveau ni du matériel.
 *
 * Table à part du contenu, à faire relire par un enseignant. Clé :
 * « TYPE.variante.étape ».
 */
export type Skill = "transitions" | "incurvation" | "impulsion" | "galop" | "abords" | "equilibre" | "confiance" | "condition" | "respect";

export const SKILLS: readonly Skill[] = ["transitions", "incurvation", "impulsion", "galop", "abords", "equilibre", "confiance", "condition", "respect"];

export const EXERCISE_SKILLS: Readonly<Record<string, readonly Skill[]>> = {
  "DRESSAGE_BASICS.0.1": ["transitions", "galop"],
  "DRESSAGE_BASICS.0.2": ["incurvation"],
  "DRESSAGE_BASICS.1.1": ["transitions", "galop"],
  "DRESSAGE_BASICS.1.2": ["incurvation", "impulsion"],
  "DRESSAGE_BASICS.2.1": ["incurvation"],
  "DRESSAGE_BASICS.2.2": ["impulsion"],
  "DRESSAGE_BASICS.3.1": ["transitions"],
  "DRESSAGE_BASICS.3.2": ["incurvation"],
  "DRESSAGE_BASICS.4.1": ["incurvation"],
  "DRESSAGE_BASICS.4.2": ["transitions"],
  "ASSOUPLISSEMENT.0.1": ["incurvation"],
  "ASSOUPLISSEMENT.0.2": ["incurvation"],
  "ASSOUPLISSEMENT.1.1": ["incurvation"],
  "ASSOUPLISSEMENT.1.2": ["impulsion", "transitions"],
  "ASSOUPLISSEMENT.2.1": ["incurvation"],
  "ASSOUPLISSEMENT.2.2": ["transitions", "incurvation"],
  "ASSOUPLISSEMENT.3.1": ["incurvation"],
  "ASSOUPLISSEMENT.3.2": ["incurvation"],
  "ASSOUPLISSEMENT.4.1": ["incurvation"],
  "ASSOUPLISSEMENT.4.2": ["impulsion"],
  "BARRES_AU_SOL.0.1": ["equilibre", "impulsion"],
  "BARRES_AU_SOL.0.2": ["equilibre"],
  "BARRES_AU_SOL.1.1": ["impulsion"],
  "BARRES_AU_SOL.1.2": ["equilibre"],
  "BARRES_AU_SOL.2.1": ["incurvation", "equilibre"],
  "BARRES_AU_SOL.2.2": ["transitions"],
  "BARRES_AU_SOL.3.1": ["incurvation"],
  "BARRES_AU_SOL.3.2": ["impulsion"],
  "BARRES_AU_SOL.4.1": ["incurvation"],
  "BARRES_AU_SOL.4.2": ["transitions"],
  "OBSTACLE.0.1": ["abords"],
  "OBSTACLE.0.2": ["abords", "equilibre"],
  "OBSTACLE.1.1": ["abords"],
  "OBSTACLE.1.2": ["equilibre"],
  "OBSTACLE.2.1": ["equilibre"],
  "OBSTACLE.2.2": ["abords", "equilibre"],
  "OBSTACLE.3.1": ["abords", "confiance"],
  "OBSTACLE.3.2": ["galop", "abords"],
  "OBSTACLE.4.1": ["confiance", "abords"],
  "OBSTACLE.4.2": ["equilibre"],
  "SORTIE_EXTERIEURE.0.1": ["condition"],
  "SORTIE_EXTERIEURE.0.2": ["galop", "condition"],
  "SORTIE_EXTERIEURE.1.1": ["condition"],
  "SORTIE_EXTERIEURE.1.2": ["confiance"],
  "SORTIE_EXTERIEURE.2.1": ["condition"],
  "SORTIE_EXTERIEURE.2.2": ["confiance"],
  "SORTIE_EXTERIEURE.3.1": ["equilibre", "condition"],
  "SORTIE_EXTERIEURE.3.2": ["condition"],
  "SORTIE_EXTERIEURE.4.1": ["condition"],
  "SORTIE_EXTERIEURE.4.2": ["confiance", "transitions"],
  "TRAVAIL_A_PIED.0.1": ["respect"],
  "TRAVAIL_A_PIED.0.2": ["impulsion"],
  "TRAVAIL_A_PIED.1.1": ["respect"],
  "TRAVAIL_A_PIED.1.2": ["respect", "transitions"],
  "TRAVAIL_A_PIED.2.1": ["respect"],
  "TRAVAIL_A_PIED.2.2": ["confiance", "respect"],
  "TRAVAIL_A_PIED.3.1": ["respect"],
  "TRAVAIL_A_PIED.3.2": ["respect"],
  "TRAVAIL_A_PIED.4.1": ["confiance"],
  "TRAVAIL_A_PIED.4.2": ["confiance"],
  "RENFORCEMENT.0.1": ["transitions"],
  "RENFORCEMENT.0.2": ["condition"],
  "RENFORCEMENT.1.1": ["condition"],
  "RENFORCEMENT.1.2": ["equilibre", "incurvation"],
  "RENFORCEMENT.2.1": ["impulsion"],
  "RENFORCEMENT.2.2": ["incurvation"],
  "RENFORCEMENT.3.1": ["transitions", "galop"],
  "RENFORCEMENT.3.2": ["equilibre"],
  "RENFORCEMENT.4.1": ["transitions"],
  "RENFORCEMENT.4.2": ["equilibre"],
};

export function exerciseHasSkill(id: string, skill: Skill): boolean {
  return EXERCISE_SKILLS[id]?.includes(skill) ?? false;
}

/** Ce qu'on peut choisir pour chaque axe (« Tu veux travailler quoi ? »). */
export const FOCUS_SKILLS: Record<ProgramFocus, readonly Skill[]> = {
  flat: ["transitions", "incurvation", "impulsion", "galop"],
  obstacles: ["abords", "equilibre", "confiance"],
  outdoor: ["confiance", "condition", "equilibre"],
  groundwork: ["respect", "confiance"],
};

export const SKILL_LABEL: Record<Skill, () => string> = {
  transitions: () => t("Les transitions"),
  incurvation: () => t("L'incurvation et la souplesse"),
  impulsion: () => t("L'impulsion et la cadence"),
  galop: () => t("Le galop"),
  abords: () => t("Les abords et la foulée"),
  equilibre: () => t("L'équilibre"),
  confiance: () => t("La confiance"),
  condition: () => t("La condition physique"),
  respect: () => t("Le respect et l'écoute"),
};

export function isSkill(v: unknown): v is Skill {
  return typeof v === "string" && (SKILLS as readonly string[]).includes(v);
}
