import { useEffect } from "react";
import { Linking, Platform, TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { FadeInView } from "@/components/FadeInView";
import { useThemeColors } from "@/theme/ThemeProvider";
import { useSubscription } from "@/subscription/store";
import { track } from "@/lib/analytics";
import { hapticTap } from "@/lib/haptics";
import { t } from "@/i18n";

const MANAGE_URL =
  Platform.OS === "ios" ? "https://apps.apple.com/account/subscriptions" : "https://play.google.com/store/account/subscriptions";

/**
 * Paiement refusé au renouvellement (décision du 2026-11-29) : l'abonné veut
 * payer mais sa carte a expiré — le désabonnement le plus évitable. Tant
 * que le store signale l'incident (délai de grâce), un bandeau en tête de
 * l'Accueil mène aux réglages d'abonnement. Pas une relance commerciale :
 * il ne se ferme pas, et disparaît seul une fois le paiement passé.
 * Doublé d'un e-mail côté serveur (webhook BILLING_ISSUE).
 */
export function BillingIssueBanner() {
  const colors = useThemeColors();
  const { billingIssue, status } = useSubscription();
  const shown = !!billingIssue && status === "active";

  useEffect(() => {
    if (shown) track("billing_issue_banner_viewed", {});
  }, [shown]);

  if (!shown) return null;
  return (
    <FadeInView>
      <View className="flex-row items-center gap-3 rounded-card bg-danger/15 p-4" accessibilityLiveRegion="polite">
        <MaterialCommunityIcons name="credit-card-off-outline" size={20} color={colors.danger} />
        <View className="flex-1 gap-1">
          <Text className="text-footnote font-semibold text-text">{t("Ton dernier paiement Premium n'est pas passé")}</Text>
          <Text className="text-caption text-muted">{t("Mets à jour ton moyen de paiement pour garder Premium. Tes données ne bougent pas.")}</Text>
        </View>
        <TouchableOpacity
          onPress={() => {
            hapticTap();
            track("billing_issue_banner_tapped", {});
            Linking.openURL(MANAGE_URL).catch(() => {});
          }}
          hitSlop={8}
          accessibilityRole="button"
        >
          <Text className="text-footnote font-bold text-danger">{t("Corriger")}</Text>
        </TouchableOpacity>
      </View>
    </FadeInView>
  );
}
