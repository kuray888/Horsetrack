/**
 * Premium « pour ce cheval » (1.4.0, décision du 2026-12-10) : le contenu
 * Premium du coach (programmes, exercices, séances détaillées) s'ouvre pour un
 * cheval si le cavalier est Premium, OU si le cheval est partagé et que son
 * propriétaire l'est : sa DP, son coach ou son groom en profitent. Même règle
 * que les créneaux réguliers côté serveur (horse_owner_has_premium). Pur, testé.
 */
export function horsePremium(input: { ownPremium: boolean; shared: boolean; ownerPremium: boolean | null }): boolean {
  return input.ownPremium || (input.shared && input.ownerPremium === true);
}
