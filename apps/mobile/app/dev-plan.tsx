import { Alert } from "react-native";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { neoArt } from "@/horses/livingArt";
import { onboardingCoatArt } from "@/onboarding/coats";
import { onboardingPlan } from "@/onboarding/plan";
import { PlanView, type PlanViewAction } from "@/onboarding/PlanView";

/**
 * Aperçu de « Le mois de … » (page 1 du paywall d'onboarding) avec des
 * données de démonstration (développement seulement). Rien n'est créé.
 * horsetrack://dev-plan (avec rythme et premier soin)
 * horsetrack://dev-plan?empty=1 (rythme passé, aucune première action)
 */
export default function DevPlan() {
  const { empty } = useLocalSearchParams<{ empty?: string }>();
  if (!__DEV__) return <Redirect href="/" />;
  const now = new Date();
  const action: PlanViewAction | null = empty
    ? null
    : { kind: "care", date: new Date(now.getFullYear(), now.getMonth(), now.getDate() + 9), label: "Maréchal-ferrant", icon: "hammer", reminder: true };
  const plan = onboardingPlan({ workload: empty ? null : "FIVE_TO_SIX", action, now });
  return (
    <PlanView
      horseName={empty ? null : "Floy"}
      photoUrl={null}
      drawing={empty ? null : neoArt("rayonnant", onboardingCoatArt("Alezan"))}
      plan={plan}
      now={now}
      onNext={() => Alert.alert("Aperçu", "Page suivante : les formules")}
      onSkip={() => router.back()}
      skipLabel="Continuer avec la version gratuite"
    />
  );
}
