import { View } from "react-native";
import { Text } from "@/components/AppText";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { coatColors, horseInitial } from "@/theme/coats";

/**
 * Le cheval sans photo (décision du 2026-12-08) : un médaillon à son
 * initiale, sur la couleur de sa robe. Sobre et jamais faux — sa photo reste
 * la vraie mascotte. Décoratif : le nom est dit à côté.
 */
export function HorseMonogram({ name, coat, size }: { name: string; coat: string | null | undefined; size: number }) {
  const { bg, fg } = coatColors(coat);
  const initial = horseInitial(name);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: "center", justifyContent: "center" }}
    >
      {initial ? (
        <Text className="font-display" style={{ color: fg, fontSize: Math.round(size * 0.44), lineHeight: Math.round(size * 0.56) }}>
          {initial}
        </Text>
      ) : (
        <MaterialCommunityIcons name="horse-variant" size={Math.round(size * 0.4)} color={fg} />
      )}
    </View>
  );
}
