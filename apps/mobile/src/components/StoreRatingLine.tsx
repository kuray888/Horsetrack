import { Platform, View } from "react-native";
import { Text } from "@/components/AppText";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { useThemeColors } from "@/theme/ThemeProvider";
import { formatRating, useStoreRating } from "@/lib/storeRating";
import { showsStoreRating } from "@/lib/storeRatingLogic";
import { LANG, t } from "@/i18n";

/**
 * « ★★★★★ 5,0 · 15 notes sur l'App Store » — note réelle, lue en direct
 * (cf. lib/storeRating.ts). Ne rend rien tant qu'elle n'est pas connue, ou
 * si elle est trop faible ou trop peu fournie.
 */
export function StoreRatingLine({ center = false }: { center?: boolean }) {
  const colors = useThemeColors();
  const rating = useStoreRating();
  if (!rating || !showsStoreRating(Platform.OS)) return null;
  const label = t("{rating} · {count} notes sur l'App Store", { rating: formatRating(rating.average, LANG), count: rating.count });
  return (
    <View className={`flex-row items-center gap-2 ${center ? "self-center" : ""}`} accessible accessibilityLabel={label}>
      <View className="flex-row" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {[0, 1, 2, 3, 4].map((i) => (
          <MaterialCommunityIcons
            key={i}
            // Étoiles fidèles à la note : 4,6 donne 4 pleines et une demie.
            name={rating.average >= i + 1 ? "star" : rating.average >= i + 0.5 ? "star-half-full" : "star-outline"}
            size={16}
            color={colors.warning}
          />
        ))}
      </View>
      <Text className="text-footnote font-semibold text-muted">{label}</Text>
    </View>
  );
}
