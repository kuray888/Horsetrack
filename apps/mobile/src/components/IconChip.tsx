import { View } from "react-native";
import { MaterialCommunityIcons, themedColor } from "@/components/ThemedIcon";
import { useOptionalThemeColors } from "@/theme/ThemeProvider";

/**
 * Icône de catégorie dans une pastille teintée (charte Indigo Lin,
 * `HTIconChip`) : fond de la couleur à 15 %, icône en couleur pleine.
 * Décorative : VoiceOver lit le texte à côté. Une couleur des tables de
 * catégories (palette claire figée) suit la palette active, fond compris.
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
  const theme = useOptionalThemeColors();
  const resolved = themedColor(color, theme);
  const tint = typeof resolved === "string" ? resolved : color;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="items-center justify-center rounded-2xl"
      style={{ width: size, height: size, backgroundColor: withAlpha(tint, 0.15) }}
    >
      <MaterialCommunityIcons name={name} size={20} color={tint} />
    </View>
  );
}

/** `#rrggbb` ou `rgb(r, g, b)` (palettes) → même couleur à `alpha`. */
export function withAlpha(color: string, alpha: number): string {
  const hex = /^#([0-9a-f]{6})$/i.exec(color);
  if (hex) return `${color}${Math.round(alpha * 255).toString(16).padStart(2, "0")}`;
  const rgb = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(color);
  if (rgb) return `rgba(${rgb[1]}, ${rgb[2]}, ${rgb[3]}, ${alpha})`;
  return color;
}
