import { useMemo, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { Text } from "@/components/AppText";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { OnboardingShell } from "@/components/onboarding";
import { FadeInView } from "@/components/FadeInView";
import { HorseMonogram } from "@/horses/components/HorseMonogram";
import { useThemeColors } from "@/theme/ThemeProvider";
import { useOnboardingSteps } from "@/onboarding/useOnboardingSteps";
import { useOnboarding } from "@/onboarding/store";
import { useAdvanceGuard } from "@/onboarding/useAdvanceGuard";
import { reminderPreviews } from "@/onboarding/reminderPreview";
import { APPT_META } from "@/agenda/meta";
import { ensureNotificationPermission } from "@/lib/notifications";
import { hapticSuccess } from "@/lib/haptics";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";

/**
 * « Je te préviens ? » (1.4.0) : la demande de notification arrive avec ce
 * qu'elle apporte, au nom du cheval — les vrais rappels que l'app enverra
 * (cf. onboarding/reminderPreview.ts). Seulement si iOS n'a jamais posé la
 * question (first-action.tsx décide) ; « Plus tard » ne bloque rien.
 */
export default function RemindersStep() {
  const steps = useOnboardingSteps();
  const colors = useThemeColors();
  const { horses, editingHorse, firstAction, setFirstAction } = useOnboarding();
  const horse = horses.find((h) => h.isPrimary) ?? horses[0] ?? editingHorse;
  const name = horse?.name.trim() || t("ton cheval");
  const guard = useAdvanceGuard();
  const [asking, setAsking] = useState(false);
  const previews = useMemo(
    () =>
      reminderPreviews({
        horseName: name,
        firstAction,
        careLabel: firstAction?.kind === "care" ? APPT_META[firstAction.careType].label : null,
        now: new Date(),
      }),
    [name, firstAction]
  );

  async function allow() {
    if (asking || guard.advanced) return;
    setAsking(true);
    const granted = await ensureNotificationPermission().catch(() => false);
    if (granted) hapticSuccess();
    if (firstAction?.kind === "care") setFirstAction({ ...firstAction, reminder: granted });
    track("onboarding_reminders_answered", { granted, later: false, previews: previews.length });
    setAsking(false);
    if (guard.tryAdvance()) router.push("/(onboarding)/result");
  }

  function later() {
    if (asking || !guard.tryAdvance()) return;
    track("onboarding_reminders_answered", { granted: false, later: true, previews: previews.length });
    router.push("/(onboarding)/result");
  }

  return (
    <OnboardingShell
      stepId="reminders"
      step={steps.total}
      total={steps.total}
      overline={t("Rappels")}
      title={t("Je te préviens pour {name} ?", { name })}
      titleAccent={name}
      subtitle={t("Voici ce que tu recevras, rien de plus.")}
      ctaLabel={asking ? t("Un instant…") : t("Activer les rappels")}
      ctaDisabled={asking}
      onNext={() => void allow()}
      ctaTestID="reminders-allow"
      secondaryLabel={t("Plus tard")}
      onSecondary={later}
    >
      <View className="gap-3">
        {previews.map((p, i) => (
          <FadeInView key={p.kind} delay={Math.min(i * 120, 360)}>
            <View
              className="flex-row gap-3 rounded-card border border-border bg-surface p-4"
              accessible
              accessibilityLabel={`${p.when}. ${p.title}. ${p.body}`}
            >
              <HorseMonogram name={horse?.name.trim() ?? ""} coat={horse?.coat} size={40} />
              <View className="flex-1 gap-1">
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-caption font-semibold uppercase text-muted">Horsetrack</Text>
                  <Text className="text-caption text-muted">{p.when}</Text>
                </View>
                <Text className="text-subhead font-semibold text-text">{p.title}</Text>
                <Text className="text-subhead text-muted">{p.body}</Text>
              </View>
            </View>
          </FadeInView>
        ))}
        <View className="flex-row items-center gap-2 px-1 pt-1">
          <MaterialCommunityIcons name="bell-off-outline" size={16} color={colors.textMuted} />
          <Text className="flex-1 text-footnote text-muted">{t("Aucune publicité. Tu peux tout couper dans Profil > Notifications.")}</Text>
        </View>
      </View>
    </OnboardingShell>
  );
}
