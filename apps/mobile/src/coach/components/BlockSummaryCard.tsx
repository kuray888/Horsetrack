import { TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import { Text } from "@/components/AppText";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { useThemeColors } from "@/theme/ThemeProvider";
import { goalTitle } from "@/coach/programFocus";
import type { ProgramBlock } from "@/coach/programHistory";
import { hapticTap } from "@/lib/haptics";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";

/** Carte d'aide de l'Accueil (today/homeHelpCards.ts) : un bloc de programme
 * est fini, son bilan attend. Disparaît une fois le bilan ouvert. */
export function BlockSummaryCard({ block, horseName }: { block: ProgramBlock; horseName: string }) {
  const colors = useThemeColors();
  return (
    <TouchableOpacity
      accessibilityRole="button"
      activeOpacity={0.85}
      onPress={() => {
        hapticTap();
        track("program_block_summary_opened", { from: "home" });
        router.push({ pathname: "/program", params: { block: block.id } });
      }}
      className="flex-row items-center gap-3 rounded-card bg-surface p-5 shadow-card"
    >
      <MaterialCommunityIcons name="flag-checkered" size={24} color={colors.accent} />
      <View className="flex-1 gap-1">
        <Text className="text-subhead font-semibold text-text">{t("Programme terminé : voir le bilan")}</Text>
        <Text className="text-footnote text-muted">{goalTitle(block.kind === "fitness" ? "fitness" : "focus", block.focus, horseName)}</Text>
      </View>
      <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textMuted} />
    </TouchableOpacity>
  );
}
