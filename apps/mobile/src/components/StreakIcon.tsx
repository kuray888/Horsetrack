import { Image } from "@/components/AppImage";

const ICONS = {
  serie: require("../../assets/icons/serie.png"),
  fer: require("../../assets/icons/fer.png"),
} as const;

/** Icônes dessinées de la série et du fer porte-bonheur (cf. assets/icons),
 * teintées par la palette comme les badges. */
export function StreakIcon({ name, size = 16, color }: { name: keyof typeof ICONS; size?: number; color: string }) {
  return (
    <Image
      source={ICONS[name]}
      style={{ width: size, height: size }}
      tintColor={color}
      contentFit="contain"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
