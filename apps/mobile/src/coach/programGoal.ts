import type { ProgramFocus } from "@/coach/program";
import { FOCUS_LABEL } from "@/coach/programFocus";
import type { Discipline } from "@/onboarding/store";
import { t } from "@/i18n";

/**
 * « Qu'est-ce que tu cherches avec … ? » (onboarding 1.4.0, décision du
 * 2026-12-11) : l'objectif du cavalier, en un toucher, qui choisit son
 * premier programme. Seuls les objectifs possibles pour ce cheval sont
 * proposés (coach/program.ts, possibleFocuses). Pur, testé.
 */
export type ProgramGoal = "guide" | "fitness" | "flat" | "obstacles" | "outdoor" | "competition";
export type GoalProgram = { kind: "fitness" } | { kind: "focus"; focus: ProgramFocus } | { kind: "competition" };

const ALL: readonly ProgramGoal[] = ["guide", "fitness", "flat", "obstacles", "outdoor", "competition"];

/** L'axe central de chaque discipline, pour « savoir quoi faire ». */
const MAIN_AXIS: Partial<Record<Discipline, ProgramFocus>> = {
  DRESSAGE: "flat",
  WESTERN: "flat",
  ATTELAGE: "flat",
  SHOW_JUMPING: "obstacles",
  HUNTER: "obstacles",
  EVENTING: "obstacles",
  LEISURE: "outdoor",
  ENDURANCE: "outdoor",
  ETHOLOGY: "groundwork",
};

export function goalChoices(possible: readonly ProgramFocus[]): ProgramGoal[] {
  return ALL.filter((g) => (g === "flat" || g === "obstacles" || g === "outdoor" ? possible.includes(g) : true));
}

export function goalProgram(goal: ProgramGoal, o: { discipline: Discipline | null; reopening: boolean; possible?: readonly ProgramFocus[] }): GoalProgram {
  if (goal === "fitness") return { kind: "fitness" };
  if (goal === "competition") return { kind: "competition" };
  if (goal !== "guide") return { kind: "focus", focus: goal };
  // « Je ne sais pas quoi faire » : on remet d'abord en forme un cheval qui reprend.
  if (o.reopening) return { kind: "fitness" };
  const main = (o.discipline && MAIN_AXIS[o.discipline]) || "flat";
  return { kind: "focus", focus: !o.possible || o.possible.includes(main) ? main : "flat" };
}

export const GOAL_LABEL: Record<ProgramGoal, () => string> = {
  guide: () => t("Savoir quoi faire à chaque séance"),
  fitness: () => t("Le remettre en forme"),
  flat: () => t("Progresser sur le plat"),
  obstacles: () => t("Progresser à l'obstacle"),
  outdoor: () => t("Prendre confiance en extérieur"),
  competition: () => t("Préparer un concours"),
};

/** Le nom du programme qu'un objectif donne, pour l'annoncer. */
export function goalProgramTitle(p: GoalProgram): string {
  if (p.kind === "fitness") return t("Remise en forme");
  if (p.kind === "competition") return t("Préparer un concours");
  return t("Progresser : {focus}", { focus: FOCUS_LABEL(p.focus) });
}
