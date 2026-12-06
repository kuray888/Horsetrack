import { useEffect, useMemo, useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import * as SecureStore from "expo-secure-store";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { FadeInView } from "@/components/FadeInView";
import { PrimaryButton } from "@/components/onboarding";
import { useThemeColors } from "@/theme/ThemeProvider";
import { useSubscription } from "@/subscription/store";
import { useHorses } from "@/horses/store";
import { useSessions } from "@/sessions/store";
import { useAgenda } from "@/agenda/store";
import { trialRecap } from "@/subscription/trialRecap";
import { formatDayMonth } from "@/subscription/paywallLogic";
import { openPaywall } from "@/subscription/paywall";
import { track } from "@/lib/analytics";
import { hapticTap } from "@/lib/haptics";
import { useEngagementSlot } from "@/today/EngagementSlot";
import { t } from "@/i18n";

/**
 * « Ton mois Premium » : les 3 derniers jours de l'essai, ce que l'essai a
 * apporté (règles et cas dans subscription/trialRecap.ts). Une carte par
 * essai : fermée, elle ne revient pas pour ce même essai.
 */
export function TrialRecapCard() {
  const colors = useThemeColors();
  const sub = useSubscription();
  const { horses } = useHorses();
  const { sessions } = useSessions();
  const { appointments, journal } = useAgenda();
  const dismissKey = `trial_recap_dismissed_${(sub.trialEndsAt ?? "none").slice(0, 10)}`;
  const [dismissed, setDismissed] = useState<boolean | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    SecureStore.getItemAsync(dismissKey)
      .then((v) => !cancelled && setDismissed(v === "1"))
      .catch(() => !cancelled && setDismissed(false));
    return () => {
      cancelled = true;
    };
  }, [dismissKey]);

  const recap = useMemo(
    () =>
      trialRecap({
        status: sub.status,
        trialEndsAt: sub.trialEndsAt,
        billingPeriod: sub.billingPeriod,
        promotional: sub.promotional,
        willRenew: sub.willRenew,
        ownHorseIds: new Set(horses.filter((h) => !h.sharedRole).map((h) => h.id)),
        sessions,
        appointments,
        journal,
      }),
    [sub.status, sub.trialEndsAt, sub.billingPeriod, sub.promotional, sub.willRenew, horses, sessions, appointments, journal]
  );
  const shown = useEngagementSlot("trial_recap", dismissed === false && recap !== null);

  useEffect(() => {
    if (shown && recap) track("trial_recap_viewed", { renews: recap.renews, days_left: recap.daysLeft });
    // Une fois par affichage de la carte.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown]);

  if (!shown || !recap) return null;

  const when =
    recap.daysLeft === 0 ? t("aujourd'hui") : recap.daysLeft === 1 ? t("demain") : t("le {date}", { date: formatDayMonth(recap.endsAt) });
  const facts = [
    recap.sessions > 0 ? { icon: "horse-variant" as const, text: t("{n} séance{s} faite{s}", { n: recap.sessions, s: recap.sessions > 1 ? "s" : "" }) } : null,
    recap.care > 0 ? { icon: "needle" as const, text: t("{n} soin{s} noté{s}", { n: recap.care, s: recap.care > 1 ? "s" : "" }) } : null,
    recap.memories > 0
      ? { icon: "notebook-outline" as const, text: t("{n} souvenir{s} gardé{s}", { n: recap.memories, s: recap.memories > 1 ? "s" : "" }) }
      : null,
  ].filter((f): f is { icon: "horse-variant" | "needle" | "notebook-outline"; text: string } => f !== null);

  return (
    <FadeInView delay={40}>
      <View className="gap-3 rounded-card border border-border bg-surface p-5 shadow-card">
        <View className="flex-row items-start gap-2">
          <View className="flex-1 gap-1">
            <Text className="text-caption font-bold uppercase tracking-wide text-link">{t("Ton mois Premium")}</Text>
            <Text className="text-body font-display text-text">
              {recap.renews ? t("Ton essai se termine {when}", { when }) : t("Premium s'arrête {when}", { when })}
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => {
              track("trial_recap_dismissed", { renews: recap.renews });
              setDismissed(true);
              SecureStore.setItemAsync(dismissKey, "1").catch(() => {});
            }}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={t("Masquer")}
          >
            <MaterialCommunityIcons name="close" size={20} color={colors.textMuted} accessibilityElementsHidden />
          </TouchableOpacity>
        </View>

        {facts.length > 0 ? (
          <View className="gap-2">
            {facts.map((f) => (
              <View key={f.icon} className="flex-row items-center gap-3">
                <View className="h-8 w-8 items-center justify-center rounded-full bg-highlight">
                  <MaterialCommunityIcons name={f.icon} size={16} color={colors.primary} />
                </View>
                <Text className="flex-1 text-subhead font-semibold text-text">{f.text}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {recap.renews ? (
          <Text className="text-footnote text-muted">
            {t("Premium continue ensuite tout seul : tes rappels, ton historique complet et le coach restent là.")}
          </Text>
        ) : (
          <>
            <Text className="text-footnote text-muted">
              {t("Ensuite, retour au gratuit : toutes tes données restent, seules les fonctions Premium s'arrêtent.")}
            </Text>
            <PrimaryButton
              label={t("Garder Premium")}
              onPress={() => {
                hapticTap();
                track("trial_recap_cta", {});
                openPaywall("trial_ending", { feature: "trial_recap_card" });
              }}
            />
          </>
        )}
      </View>
    </FadeInView>
  );
}
