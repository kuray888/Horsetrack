import { TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { MaterialCommunityIcons as BaseIcons } from "@expo/vector-icons";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { chipIconKind } from "@/components/chipIcon";
import { useThemeColors } from "@/theme/ThemeProvider";
import { animateNextLayout } from "@/lib/motion";
import { hapticTap } from "@/lib/haptics";

export type IconSpec = { name: keyof typeof MaterialCommunityIcons.glyphMap; color: string };

/** Sélecteur à puces générique — icône MaterialCommunityIcons ou emoji (string).
 * Utilisé pour tous les formulaires (type, catégorie, discipline, humeur…). */
export function ChipSelect<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string; icon: string | IconSpec }[];
  value: T | null;
  onChange: (v: T) => void;
}) {
  const colors = useThemeColors();
  return (
    <View className="flex-row flex-wrap gap-2">
      {options.map((opt) => {
        const selected = value === opt.value;
        return (
          <TouchableOpacity
            key={opt.value}
            onPress={() => onChange(opt.value)}
            activeOpacity={0.8}
            accessibilityLabel={opt.label}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            className={`flex-row items-center gap-2 rounded-full border px-4 py-2 ${
              selected ? "border-primary bg-highlight" : "border-border bg-surface"
            }`}
          >
            {typeof opt.icon === "string" ? (
              chipIconKind(opt.icon, BaseIcons.glyphMap) === "glyph" ? (
                <MaterialCommunityIcons
                  name={opt.icon as IconSpec["name"]}
                  size={16}
                  color={colors.primary}
                  accessibilityElementsHidden
                />
              ) : (
                <Text className="text-subhead" accessibilityElementsHidden importantForAccessibility="no">
                  {opt.icon}
                </Text>
              )
            ) : (
              <MaterialCommunityIcons name={opt.icon.name} size={16} color={opt.icon.color} accessibilityElementsHidden />
            )}
            <Text className={`text-subhead font-semibold ${selected ? "text-primary" : "text-text"}`}>{opt.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

/** Bouton "+ Ajouter…" en pointillés. `color` est fourni par l'appelant (theme
 * statique ou useThemeColors) plutôt que résolu ici, pour ne changer le
 * comportement d'aucun écran existant. */
export function AddToggle({ label, onPress, color }: { label: string; onPress: () => void; color: string }) {
  return (
    <TouchableOpacity
      onPress={() => {
        animateNextLayout();
        hapticTap();
        onPress();
      }}
      activeOpacity={0.8}
      accessibilityRole="button"
      className="flex-row items-center justify-center gap-2 rounded-card border border-dashed border-primary p-4"
    >
      <MaterialCommunityIcons name="plus" size={20} color={color} />
      <Text className="text-body font-semibold text-primary">{label}</Text>
    </TouchableOpacity>
  );
}
