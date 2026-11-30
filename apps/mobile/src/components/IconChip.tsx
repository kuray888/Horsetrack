import { View } from "react-native";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";

/**
 * Icône de catégorie dans une pastille teintée (charte Indigo Lin,
 * `HTIconChip`) : fond de la couleur à 15 %, icône en couleur pleine.
 * Décorative : VoiceOver lit le texte à côté.
 */
export function IconChip({
  name,
  color,
  size = 40,
}: {
  name: keyof typeof MaterialCommunityIcons.glyphMap;
  color: string;
  size?: 36 | 40 | 44;
}) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="items-center justify-center rounded-2xl"
      style={{ width: size, height: size, backgroundColor: `${color}26` }}
    >
      <MaterialCommunityIcons name={name} size={20} color={color} />
    </View>
  );
}
