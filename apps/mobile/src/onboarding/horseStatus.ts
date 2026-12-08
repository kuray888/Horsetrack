import type { HorseFitnessLevel, InjuryDraft } from "@/onboarding/store";

/**
 * « Comment va {cheval} ? » (onboarding, coach de la semaine, 1.4.0) : un
 * toucher, rangé dans les champs existants du cheval (forme, blessures).
 * Blessé ou au repos : le coach ne propose aucune séance. Pur, testé.
 */
export type HorseStatus = "fit" | "reopening" | "resting" | "injured";

/** Blessure ajoutée par cet écran (reconnaissable pour pouvoir l'enlever). */
const STATUS_INJURY_ID = "onboarding-status";

export function horseStatusPatch(
  status: HorseStatus,
  injuries: InjuryDraft[]
): { fitnessLevel: HorseFitnessLevel | null; injuries: InjuryDraft[] } {
  const others = injuries.filter((i) => i.localId !== STATUS_INJURY_ID);
  if (status === "injured") {
    return {
      fitnessLevel: null,
      injuries: [...others, { localId: STATUS_INJURY_ID, type: "Soins en cours", occurredAt: null, recoveryStatus: "IN_PROGRESS", note: "" }],
    };
  }
  const fitnessLevel: HorseFitnessLevel = status === "fit" ? "GOOD" : status === "reopening" ? "REOPENING" : "RESTING";
  return { fitnessLevel, injuries: others };
}

export function statusOf(h: { fitnessLevel: HorseFitnessLevel | null; injuries: InjuryDraft[] }): HorseStatus | null {
  if (h.injuries.some((i) => i.localId === STATUS_INJURY_ID)) return "injured";
  if (h.fitnessLevel === "RESTING") return "resting";
  if (h.fitnessLevel === "REOPENING") return "reopening";
  if (h.fitnessLevel === "GOOD" || h.fitnessLevel === "PEAK") return "fit";
  return null;
}

export function coachCanPlan(status: HorseStatus | null): boolean {
  return status !== "injured" && status !== "resting";
}
