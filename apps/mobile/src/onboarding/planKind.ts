/**
 * Page 1 du paywall d'onboarding : « Sa première semaine » (v4) ou « Le mois
 * de … » (v3, cheval blessé ou au repos). La page 2 (PaywallView) envoyait
 * toujours « v4 » quand le coach était allumé, ce qui faussait la comparaison
 * v3 / v4 dans PostHog. Mémoire de la session seulement. Pur, testé.
 */
export type PlanKind = "first_week" | "month";

let current: PlanKind | null = null;

export function setPlanKind(kind: PlanKind) {
  current = kind;
}
export function getPlanKind(): PlanKind | null {
  return current;
}

export function paywallVersionFor(placement: string, planKind: PlanKind | null): "v2" | "v3" | "v4" {
  if (placement !== "onboarding") return "v2";
  return planKind === "first_week" ? "v4" : "v3";
}
