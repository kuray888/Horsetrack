/**
 * Barre « séance en cours » (ActiveSessionBar), montée une fois à la racine :
 * une séance guidée ou une séance en direct continue quand on quitte son
 * écran, la barre la garde visible sur toutes les pages et y ramène d'un
 * toucher. Jamais sur l'écran de la séance elle-même, ni pendant l'onboarding
 * ou la connexion. Pur, testé.
 */
export type ActiveKind = "guided" | "ride";

export function activeSessionBar(input: {
  segments: readonly string[];
  guided: { done: boolean } | null;
  ride: { ended: boolean } | null;
}): { kind: ActiveKind; aboveTabs: boolean } | null {
  const first = input.segments[0] ?? "";
  if (first === "(onboarding)" || first === "(auth)") return null;
  const aboveTabs = first === "(tabs)";
  // La séance guidée d'abord : c'est elle qu'on suit pas à pas.
  if (input.guided && first !== "guided-session") return { kind: "guided", aboveTabs };
  if (input.ride && first !== "ride" && first !== "ride-replay") return { kind: "ride", aboveTabs };
  return null;
}
