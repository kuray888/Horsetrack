import type { HorseFitnessLevel, HorseRecoveryStatus } from "@/onboarding/store";

/**
 * « Il reprend le travail » (coach de la semaine) : un cheval blessé ou au
 * repos repasse « en reprise » (40 min au plus, ni saut ni côte, cf.
 * coach/constraints.ts), le vétérinaire ayant autorisé la reprise. La
 * blessure en cours devient « rétablie » : la passer « séquelle à
 * surveiller » l'aurait privé de saut pour toujours. Une séquelle déjà
 * déclarée reste telle quelle. Pur, testé.
 */
export function resumeWorkPatch<I extends { recoveryStatus: HorseRecoveryStatus | null }>(h: {
  fitnessLevel: HorseFitnessLevel | null;
  injuries: I[];
}): { fitnessLevel: HorseFitnessLevel; injuries: I[] } {
  return {
    fitnessLevel: "REOPENING",
    injuries: h.injuries.map((i) => (i.recoveryStatus === "IN_PROGRESS" ? { ...i, recoveryStatus: "RECOVERED" as const } : i)),
  };
}
