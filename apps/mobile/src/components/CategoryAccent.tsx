import { View } from "react-native";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { IconChip } from "@/components/IconChip";
import { useTheme } from "@/theme/ThemeProvider";
import { categoryColorsFor } from "@/theme/palettes";
import type { Category } from "@/today/homeDashboard";

/** Couleur d'une catégorie pour le mode affiché. */
export function useCategoryColor(category: Category): string {
  const { scheme } = useTheme();
  return categoryColorsFor(scheme)[category];
}

/** Début d'une carte d'événement (charte Indigo Lin) : barre verticale de la
 * couleur de catégorie, puis l'icône dans sa pastille teintée. */
export function CategoryAccent({
  category,
  icon,
  dimmed = false,
}: {
  category: Category;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  dimmed?: boolean;
}) {
  const color = useCategoryColor(category);
  return (
    <View className={`flex-row items-center gap-3 self-stretch ${dimmed ? "opacity-50" : ""}`}>
      <View className="w-1 self-stretch rounded-full" style={{ backgroundColor: color }} />
      <IconChip name={icon} color={color} size={40} />
    </View>
  );
}
