import { Alert } from "react-native";
import { Redirect, router } from "expo-router";
import { PaywallView } from "@/components/PaywallView";

/**
 * Aperçu du paywall avec des données de démonstration (développement
 * seulement : dans un build, la route renvoie à l'accueil). Aucun achat :
 * les boutons n'affichent qu'une alerte. horsetrack://dev-paywall
 */
export default function DevPaywall() {
  if (!__DEV__) return <Redirect href="/" />;
  const now = new Date();
  return (
    <PaywallView
      placement="onboarding"
      horseNames={["Floy", "Tornado"]}
      nextCare={{ label: "Vermifuge", date: new Date(now.getFullYear(), now.getMonth(), now.getDate() + 10) }}
      onSubscribe={(p) => Alert.alert("Aperçu", `Achat simulé : ${p}`)}
      onClose={() => router.back()}
      onSkip={() => router.back()}
      onRestore={() => Alert.alert("Aperçu", "Restauration simulée")}
    />
  );
}
