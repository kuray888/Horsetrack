import { ARENA_SIZE_LABEL, PLACE_LABEL } from "@/coach/groundsLabels";
import type { RiderLevel } from "@/onboarding/store";
import type { Grounds } from "@/coach/availability";
import { SKILL_LABEL, type Skill } from "@/coach/exerciseSkills";
import { LOCALE, t } from "@/i18n";

/** Le Galop dit simplement (le niveau du cavalier). */
export const RIDER_LEVEL_SHORT: Record<RiderLevel, () => string> = {
  BEGINNER: () => t("Débutant"),
  GALOP_1_4: () => t("Galop 1 à 4"),
  GALOP_5_7: () => t("Galop 5 à 7"),
  AMATEUR: () => t("Amateur"),
  PRO: () => t("Pro"),
};

/** Les niveaux proposés quand il manque (programme) : un toucher. */
export const RIDER_LEVEL_CHOICES: readonly RiderLevel[] = ["BEGINNER", "GALOP_1_4", "GALOP_5_7", "AMATEUR"];

const weekdayShort = (iso: number) =>
  // 1er janvier 2024 : un lundi.
  new Date(2024, 0, iso).toLocaleDateString(LOCALE, { weekday: "short" }).replace(".", "");

/**
 * « Fait pour {cheval} : … » (décision du 2026-12-12) : ce que le programme a
 * VRAIMENT pris en compte, en mots courts, pour que le sur-mesure se voie.
 * Rien d'inventé : seulement ce qui est connu. Pur, testé.
 */
export function tailoredFor(input: {
  riderLevel: RiderLevel | null;
  weekdays: readonly number[];
  minutes: number;
  ageYears: number | null;
  grounds?: Grounds;
  skill?: Skill | null;
  /** La compétence vient de « Ce qui a coincé ? » (today/workOn.ts). */
  skillFromWorkOn?: boolean;
  levelShift?: number;
  feltHard?: boolean;
}): string[] {
  const out: string[] = [];
  if (input.skill) out.push(input.skillFromWorkOn ? t("Ce qui a coincé : {skill}", { skill: SKILL_LABEL[input.skill]() }) : SKILL_LABEL[input.skill]());
  if (input.riderLevel) out.push(RIDER_LEVEL_SHORT[input.riderLevel]());
  if (input.weekdays.length === 7) out.push(t("Tous les jours"));
  else if (input.weekdays.length) out.push([...input.weekdays].sort((a, b) => a - b).map(weekdayShort).join(", "));
  out.push(t("{n} min au plus", { n: input.minutes }));
  if (input.ageYears !== null && input.ageYears >= 0) out.push(t("{n} ans", { n: input.ageYears }));
  // Où il monte, s'il l'a dit (« Carrière 20 × 60 m, extérieur »).
  const places = input.grounds?.places;
  if (places?.length) {
    const size = input.grounds?.arenaSize ? ` ${ARENA_SIZE_LABEL[input.grounds.arenaSize]()}` : "";
    const first = places.find((p) => p === "arena" || p === "indoor");
    out.push(places.map((p) => (p === first ? `${PLACE_LABEL[p]()}${size}` : PLACE_LABEL[p]().toLowerCase())).join(", "));
  }
  if (input.grounds?.poles === false) out.push(t("Sans barres"));
  else if (input.grounds?.cavaletti === false) out.push(t("Sans cavalettis"));
  if (input.grounds?.jumps === false) out.push(t("Sans obstacles"));
  if (input.grounds?.trails === false && !places) out.push(t("Sans chemins"));
  if (input.levelShift && input.levelShift > 0) out.push(t("Un cran plus haut que le dernier programme"));
  if (input.levelShift && input.levelShift < 0) out.push(t("Plus simple que le dernier programme"));
  if (input.feltHard) out.push(t("Séances jugées dures : durée gardée"));
  return out;
}
