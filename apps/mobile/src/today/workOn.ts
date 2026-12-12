import { FOCUS_SKILLS, isSkill, type Skill } from "@/coach/exerciseSkills";
import type { ProgramFocus } from "@/coach/program";

/**
 * « Ce qui a coincé ? » (décision du 2026-12-12) : après « Comment c'était ? »
 * en fin de séance guidée, un toucher facultatif sur ce qui a coincé. Sur
 * l'appareil seulement (`work_on_v1`). Gin le reprend : la semaine du coach
 * et le programme suivant choisissent d'abord les exercices de cette
 * compétence (sans jamais sortir des règles de sécurité, du niveau ni du
 * matériel). Vaut 6 semaines (la durée d'un bloc), le plus récent gagne ;
 * « Rien de spécial » l'efface. Pur, testé.
 */
export type WorkOnRecord = { day: string; skill: Skill | null };
export type WorkOnMap = Record<string, WorkOnRecord>;

/** Ce qu'on propose : ce qui se travaille dans une séance montée ou à pied. */
export const WORK_ON_CHOICES: readonly Skill[] = ["transitions", "incurvation", "impulsion", "galop", "abords", "equilibre", "confiance", "respect"];

export const WORK_ON_VALID_DAYS = 42;

const isoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function withWorkOn(map: WorkOnMap, horseId: string, skill: Skill | null, now: Date = new Date()): WorkOnMap {
  return { ...map, [horseId]: { day: isoDate(now), skill } };
}

/** Ce qui a coincé pour ce cheval, encore valable (null sinon). */
export function workOnOf(map: WorkOnMap | null | undefined, horseId: string, now: Date): Skill | null {
  const r = map && typeof map === "object" ? map[horseId] : undefined;
  if (!r || !isSkill(r.skill) || typeof r.day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(r.day)) return null;
  const [y, m, d] = r.day.split("-").map(Number);
  const days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - new Date(y, m - 1, d).getTime()) / 86_400_000);
  return days >= 0 && days <= WORK_ON_VALID_DAYS ? r.skill : null;
}

/** La compétence à proposer d'office pour un programme « progresser » sur
 * cet axe : seulement si elle en fait partie. */
export function workOnForFocus(skill: Skill | null, focus: ProgramFocus): Skill | null {
  return skill && FOCUS_SKILLS[focus].includes(skill) ? skill : null;
}

/** L'axe qui travaille le mieux ce qui a coincé, parmi ceux possibles. */
export function focusForWorkOn(skill: Skill | null, possible: readonly ProgramFocus[]): ProgramFocus | null {
  if (!skill) return null;
  return possible.find((f) => FOCUS_SKILLS[f].includes(skill)) ?? null;
}
