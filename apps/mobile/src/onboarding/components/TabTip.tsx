import { TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { FadeInView } from "@/components/FadeInView";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { useThemeColors } from "@/theme/ThemeProvider";
import { shouldShowTabTip, TAB_TIPS, type TabKey } from "@/onboarding/tabTips";
import { dismissTabTip, useTabTipsState } from "@/onboarding/tabTipsStore";
import { hapticSelection } from "@/lib/haptics";
import { animateNextLayout } from "@/lib/motion";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";

/** Bulle d'aide d'un onglet, la première fois seulement (1.4.0). */
export function TabTip({ tab }: { tab: TabKey }) {
  const colors = useThemeColors();
  const state = useTabTipsState();
  if (!shouldShowTabTip(state, tab)) return null;
  const tip = TAB_TIPS[tab];
  return (
    <FadeInView>
      <View className="flex-row items-center gap-3 rounded-card bg-highlight p-4" accessibilityLiveRegion="polite">
        <MaterialCommunityIcons name={tip.icon as never} size={20} color={colors.primary} />
        <Text className="flex-1 text-footnote text-text">{tip.text()}</Text>
        <TouchableOpacity
          onPress={() => {
            hapticSelection();
            animateNextLayout();
            track("tab_tip_dismissed", { tab });
            dismissTabTip(tab);
          }}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={t("J'ai compris")}
        >
          <MaterialCommunityIcons name="close" size={20} color={colors.textMuted} />
        </TouchableOpacity>
      </View>
    </FadeInView>
  );
}
