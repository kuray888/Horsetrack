import { TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { CoachMascot } from "@/components/CoachMascot";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { useThemeColors } from "@/theme/ThemeProvider";
import { markFeedbackDone } from "@/today/feedbackStore";
import { openSupportEmail } from "@/lib/links";
import { animateNextLayout } from "@/lib/motion";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";

/** « Ton avis » (1.4.0, cf. today/homeHelpCards.ts) : au 3e jour, une fois.
 * Écrire à l'équipe ou fermer la retire pour de bon. */
export function FeedbackCard() {
  const colors = useThemeColors();
  function done(answer: boolean) {
    animateNextLayout();
    markFeedbackDone();
    track("feedback_card", { answer });
    if (answer) void openSupportEmail();
  }
  return (
    <View className="flex-row items-start gap-3 rounded-card border border-border bg-surface p-4 shadow-card">
      <CoachMascot size={40} />
      <View className="flex-1 gap-2">
        <Text className="text-body font-semibold text-text">{t("Tu utilises Horsetrack depuis quelques jours")}</Text>
        <Text className="text-subhead text-muted">{t("Qu'est-ce qui te manque, qu'est-ce qui te gêne ? On lit chaque message.")}</Text>
        <TouchableOpacity accessibilityRole="button" onPress={() => done(true)} className="self-start rounded-full bg-primary px-4 py-2">
          <Text className="text-subhead font-bold text-on-primary">{t("Donner mon avis")}</Text>
        </TouchableOpacity>
      </View>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={t("Fermer")} hitSlop={10} onPress={() => done(false)}>
        <MaterialCommunityIcons name="close" size={20} color={colors.textMuted} />
      </TouchableOpacity>
    </View>
  );
}
