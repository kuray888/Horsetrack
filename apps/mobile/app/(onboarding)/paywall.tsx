import { PaywallView } from "@/components/PaywallView";
import { useSubscribeFlow, type BillingPeriod } from "@/subscription/store";
import { leadBenefitFor } from "@/onboarding/needs";
import { useFinishOnboarding } from "@/onboarding/useFinishOnboarding";

/** Pivot freemium du 2026-09-03 (v2) : présente l'abonnement Premium à la fin
 * de l'onboarding, mais reste "skippable" via onSkip — contrairement à
 * l'ancien palier unique, il existe un vrai palier gratuit permanent pour
 * continuer sans payer (cf. PaywallView "Continuer avec le palier gratuit").
 * Depuis la 1.5.0, page 2 du paywall d'onboarding, après « Le mois de … »
 * (plan.tsx) ; la fin du parcours est partagée (useFinishOnboarding). */
export default function OnboardingPaywall() {
  const { submitting, subscribe, restoring, restore } = useSubscribeFlow();
  const { finish, skipToFree, namedHorses, heroPhotoUrl, skipLabel, nextCare, needs } = useFinishOnboarding();

  async function onSubscribe(period: BillingPeriod) {
    await subscribe(period, finish, "onboarding");
  }

  return (
    <PaywallView
      placement="onboarding"
      leadBenefit={leadBenefitFor(needs)}
      horseNames={namedHorses}
      heroPhotoUrl={heroPhotoUrl}
      onSubscribe={onSubscribe}
      onSkip={() => void skipToFree()}
      // Bandeau de la promo : seulement avec un seul cheval, que la version
      // gratuite garde entier (au-delà, finir en gratuit écarterait les
      // autres chevaux avant que la remise soit confirmée).
      onPromoSelected={namedHorses.length <= 1 ? () => void finish(undefined, "onboarding_banner") : undefined}
      skipLabel={skipLabel}
      nextCare={nextCare}
      // Abonnement retrouvé : l'onboarding se termine comme après un achat
      // (chevaux gardés, bienvenue Premium), au lieu de rester sur le paywall.
      onRestore={() => void restore((persisted) => finish(persisted))}
      submitting={submitting}
      restoring={restoring}
    />
  );
}
