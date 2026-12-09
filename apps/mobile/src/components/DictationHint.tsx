import { View } from "react-native";
import { Text } from "@/components/AppText";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { useThemeColors } from "@/theme/ThemeProvider";
import { t } from "@/i18n";

/** Sous un champ de notes (1.4.0) : la dictée du clavier suffit pour noter
 * une séance sans taper, gants aux mains — aucun micro ni accord de plus. */
export function DictationHint() {
  const colors = useThemeColors();
  return (
    <View className="flex-row items-center gap-1">
      <MaterialCommunityIcons name="microphone-outline" size={16} color={colors.textMuted} />
      <Text className="flex-1 text-footnote text-muted">{t("Les mains prises ? Touche le micro du clavier pour dicter.")}</Text>
    </View>
  );
}
