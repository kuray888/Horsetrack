/**
 * Achat de test (sandbox : TestFlight, compte de test Apple ou Google) ?
 * Envoyé avec `purchase_completed` pour que PostHog sépare les vrais achats
 * des essais internes. La référence des revenus reste RevenueCat.
 */
type CustomerInfoLike = { entitlements: { active: Record<string, { isSandbox: boolean }> } };

export function isSandboxCustomer(info: CustomerInfoLike): boolean {
  return Object.values(info.entitlements.active).some((e) => e.isSandbox);
}
