import type { HorseFitnessLevel, HorseRecoveryStatus } from "@/onboarding/store";

/**
 * « Il reprend le travail » (coach de la semaine) : un cheval blessé ou au
 * repos repasse « en reprise ». Une blessure en cours devient « séquelle à
 * surveiller » (jamais « rétablie » d'office) : le coach reste prudent, sans
 * saut ni côte, intensité modérée (coach/constraints.ts). Pur, testé.
 */
export function resumeWorkPatch<I extends { recoveryStatus: HorseRecoveryStatus | null }>(h: {
  fitnessLevel: HorseFitnessLevel | null;
  injuries: I[];
}): { fitnessLevel: HorseFitnessLevel; injuries: I[] } {
  return {
    fitnessLevel: "REOPENING",
    injuries: h.injuries.map((i) => (i.recoveryStatus === "IN_PROGRESS" ? { ...i, recoveryStatus: "ONGOING" as const } : i)),
  };
}
