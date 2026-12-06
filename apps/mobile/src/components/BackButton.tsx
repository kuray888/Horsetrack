import { TouchableOpacity } from "react-native";
import { router } from "expo-router";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { useThemeColors } from "@/theme/ThemeProvider";
import { t } from "@/i18n";

/** Chevron de retour réutilisable pour les écrans poussés (push, pas modale)
 * qui n'ont pas de header natif (cf. app/_layout.tsx, headerShown: false
 * partout) — le swipe iOS et le bouton Android fonctionnent déjà nativement,
 * ce composant n'ajoute que l'affordance visuelle, absente jusqu'ici en
 * dehors des modales (qui, elles, utilisent une icône "close" séparée, cf.
 * share-horse-modal.tsx).
 *
 * `onPress` optionnel : par défaut `router.back()`, mais un écran atteint en
 * traversant deux navigateurs différents (Stack racine → Tabs imbriqués,
 * ex: Horse Hub → onglet "agenda" cachée) doit fournir une cible explicite —
 * revenir vers un écran déjà présent à la base de la pile Tabs efface tout
 * ce qui était empilé par-dessus (dont le Horse Hub), laissant `router.back()`
 * sans historique où revenir (cf. audit pré-publication). */
export function BackButton({ onPress }: { onPress?: () => void }) {
  const colors = useThemeColors();
  return (
    <TouchableOpacity
      onPress={onPress ?? (() => router.back())}
      accessibilityLabel={t("Retour")}
      accessibilityRole="button"
      // Bouton rond à fine bordure (charte Indigo Lin), cible de 44 pt.
      className="mr-1 h-11 w-11 items-center justify-center rounded-full border border-border bg-surface"
    >
      <MaterialCommunityIcons name="chevron-left" size={24} color={colors.text} accessibilityElementsHidden />
    </TouchableOpacity>
  );
}
