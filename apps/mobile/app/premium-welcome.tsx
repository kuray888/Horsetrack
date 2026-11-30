import { useEffect, useState } from "react";
import { View, TouchableOpacity, ScrollView } from "react-native";
import { Text } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, type Href } from "expo-router";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { PrimaryButton } from "@/components/onboarding";
import { FadeInView } from "@/components/FadeInView";
import { useThemeColors } from "@/theme/ThemeProvider";
import { useSubscription } from "@/subscription/store";
import { useHorses } from "@/horses/store";
import { ensureNotificationPermission, getNotificationStatus } from "@/lib/notifications";
import { syncTrialLifecycle } from "@/subscription/trialLifecycle";
import { formatDayMonth, formatFullDate, trialReminderDate } from "@/subscription/paywallLogic";
import { track } from "@/lib/analytics";
import { hapticSuccess } from "@/lib/haptics";
import { t } from "@/i18n";

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

/**
 * Écran affiché juste après un achat ou un début d'essai (cf. app/paywall.tsx
 * et (onboarding)/paywall.tsx) : confirme ce qui vient d'être débloqué, dit
 * quand l'essai se termine et quand on préviendra, demande l'autorisation de
 * notification avec une raison concrète, et propose trois premières actions
 * Premium — la conversion essai → abonnement dépend de l'usage pendant l'essai.
 */
export default function PremiumWelcome() {
  const colors = useThemeColors();
  const subscription = useSubscription();
  const { status, trialEndsAt, billingPeriod } = subscription;
  const { horses, selectedHorse } = useHorses();
  const [notifGranted, setNotifGranted] = useState<boolean | null>(null);

  const ownedHorses = horses.filter((h) => !h.sharedRole);
  const horse = selectedHorse && !selectedHorse.sharedRole ? selectedHorse : ownedHorses[0];
  const trialing = status === "trialing" && !!trialEndsAt;
  const end = trialEndsAt ? new Date(trialEndsAt) : null;
  const remindAt = end ? trialReminderDate(end) : null;

  useEffect(() => {
    track("premium_welcome_viewed", { status });
    // Seul écran atteint par tous les chemins d'activation (paywall,
    // onboarding, code d'offre App Store) : le moment de le faire sentir.
    hapticSuccess();
    getNotificationStatus()
      .then(setNotifGranted)
      .catch(() => setNotifGranted(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function enableNotifications() {
    track("premium_welcome_action", { action: "notifications" });
    const granted = await ensureNotificationPermission().catch(() => false);
    setNotifGranted(granted);
    // Bascule le rappel de fin d'essai de l'email vers la notification.
    if (granted) void syncTrialLifecycle({ status, trialEndsAt, billingPeriod });
  }

  function go(action: string, href: Href) {
    track("premium_welcome_action", { action });
    router.replace(href);
  }

  const actions: { key: string; icon: IconName; title: string; href: Href }[] = [
    ownedHorses.length < 2
      ? { key: "add_horse", icon: "horse-variant", title: t("Ajoute tes autres chevaux"), href: "/add-horse-modal" }
      : {
          key: "share",
          icon: "account-multiple-outline",
          title: t("Invite ta demi-pension ou ton coach"),
          href: `/share-horse-modal?horseId=${horse?.id ?? ""}` as Href,
        },
    ...(horse
      ? [
          {
            key: "reminder",
            icon: "bell-ring-outline" as IconName,
            title: t("Programme un rappel pour le prochain soin de {name}", { name: horse.name }),
            href: `/horse/${horse.id}/sante` as Href,
          },
          {
            key: "document",
            icon: "folder-lock-outline" as IconName,
            title: t("Range une ordonnance ou une facture"),
            href: `/horse/${horse.id}/documents` as Href,
          },
        ]
      : []),
  ];

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <ScrollView contentContainerClassName="px-5 pt-8 pb-4 gap-6" showsVerticalScrollIndicator={false}>
        <FadeInView>
          <View className="gap-2">
            <Text className="text-3xl font-display leading-tight tracking-tight text-text" testID="premium-welcome-title">
              {t("Bienvenue dans Premium")}
            </Text>
            <Text className="text-base text-muted">
              {trialing && end
                ? billingPeriod === null
                  ? t("Ton essai offert est actif jusqu'au {formatFullDate}.", { formatFullDate: formatFullDate(end) })
                  : t("Ton essai est actif jusqu'au {formatFullDate}.{v}", { formatFullDate: formatFullDate(end), v: remindAt ? ` On te préviendra le ${formatDayMonth(remindAt)}, avant la fin.` : "" })
                : t("Merci ! Toutes les fonctionnalités Premium sont débloquées.")}
            </Text>
          </View>
        </FadeInView>

        {notifGranted === false ? (
          <FadeInView delay={100}>
            <View className="gap-3 rounded-card bg-highlight p-4">
              <View className="flex-row items-center gap-2">
                <MaterialCommunityIcons name="bell-outline" size={20} color={colors.primary} />
                <Text className="flex-1 text-base font-bold text-text">{t("Être prévenu à temps")}</Text>
              </View>
              <Text className="text-sm text-muted">
                {trialing
                  ? t("Active les notifications pour recevoir tes rappels de soins, et notre message avant la fin de l'essai. Sans elles, on te préviendra par email.")
                  : t("Active les notifications pour recevoir tes rappels de soins avant chaque rendez-vous.")}
              </Text>
              <TouchableOpacity onPress={enableNotifications} activeOpacity={0.85} className="self-start rounded-full bg-primary px-5 py-3">
                <Text className="text-sm font-bold text-on-primary">{t("Activer les notifications")}</Text>
              </TouchableOpacity>
            </View>
          </FadeInView>
        ) : null}

        <FadeInView delay={180}>
          <View className="gap-3">
            <Text className="text-sm font-bold uppercase tracking-wide text-link">{t("Pour bien démarrer")}</Text>
            {actions.map((a) => (
              <TouchableOpacity
                key={a.key}
                onPress={() => go(a.key, a.href)}
                activeOpacity={0.85}
                className="flex-row items-center gap-3 rounded-card border border-border bg-surface p-4 shadow-card"
              >
                <View className="h-10 w-10 items-center justify-center rounded-full bg-highlight">
                  <MaterialCommunityIcons name={a.icon} size={20} color={colors.primary} />
                </View>
                <Text className="flex-1 text-base font-semibold text-text">{a.title}</Text>
                <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textMuted} />
              </TouchableOpacity>
            ))}
          </View>
        </FadeInView>
      </ScrollView>

      <View className="px-5 pb-2 pt-3">
        <PrimaryButton
          label={t("C'est parti")}
          onPress={() => {
            track("premium_welcome_action", { action: "close" });
            if (router.canGoBack()) router.back();
            else router.replace("/(tabs)/today");
          }}
        />
      </View>
    </SafeAreaView>
  );
}
