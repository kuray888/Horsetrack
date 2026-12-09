import { useState } from "react";
import { Linking, TouchableOpacity, View } from "react-native";
import { IconChip } from "@/components/IconChip";
import { Text } from "@/components/AppText";
import { router } from "expo-router";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { PressableCard } from "@/components/PressableCard";
import { FadeInView } from "@/components/FadeInView";
import { CircularProgress } from "@/components/CircularProgress";
import { useThemeColors } from "@/theme/ThemeProvider";
import { ensureNotificationPermission, type NotificationPermissionState } from "@/lib/notifications";
import { dailyTip, type TipTheme } from "@/lib/dailyTips";
import { ExpandChevron } from "@/components/motion";
import { hapticSelection } from "@/lib/haptics";
import { animateNextLayout } from "@/lib/motion";
import { track } from "@/lib/analytics";
import type { Discipline } from "@/onboarding/store";
import type { Horse } from "@/horses/store";
import type { HorseAlert } from "@/horses/alerts";
import { eventTime, planningFocusParams, type UnifiedEvent } from "@/planning/unifiedEvents";
import { formatWhen, weeklyRecapMessage } from "@/today/todayFormat";
import { upcomingEventMeta } from "@/today/upcomingEventMeta";
import { t } from "@/i18n";
import { SectionHeader } from "@/components/SectionHeader";
import { StreakIcon } from "@/components/StreakIcon";

/** Cartes secondaires de l'Accueil, sorties de app/(tabs)/today.tsx. */

const CARD = "rounded-card bg-surface p-5 shadow-card";

/** Bilan de l'année (décembre → mi-janvier, cf. review/yearReview.ts). */
export function YearReviewBanner({ horse, year }: { horse: Horse; year: number }) {
  const colors = useThemeColors();
  return (
    <FadeInView delay={56}>
      <PressableCard
        accessibilityRole="button"
        onPress={() => router.push({ pathname: "/wrapped", params: { id: horse.id, year: String(year) } })}
        className="flex-row items-center gap-3 rounded-card border border-border bg-surface p-4 shadow-card"
      >
        <IconChip name="party-popper" color={colors.primary} />
        <Text className="flex-1 text-subhead font-semibold text-text">
          {t("Ton année {year} avec {name} est prête", { year, name: horse.name })}
        </Text>
        <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textMuted} />
      </PressableCard>
    </FadeInView>
  );
}

const TIP_THEME_META: Record<TipTheme, { label: string; icon: keyof typeof MaterialCommunityIcons.glyphMap }> = {
  health: { label: t("Santé"), icon: "stethoscope" },
  feeding: { label: t("Alimentation"), icon: "barley" },
  tack: { label: t("Matériel"), icon: "toolbox-outline" },
  wellbeing: { label: t("Bien-être"), icon: "heart-outline" },
  work: { label: t("Travail"), icon: "horse-variant" },
  safety: { label: t("Sécurité"), icon: "shield-check-outline" },
  season: { label: t("Saison"), icon: "weather-partly-cloudy" },
};

/** Conseil du jour (1.4.0) : son thème, la phrase, puis au toucher le
 * détail et la source (cf. lib/dailyTips.ts). */
export function DailyTipCard({ discipline }: { discipline: Discipline | null }) {
  const colors = useThemeColors();
  const [open, setOpen] = useState(false);
  const tip = dailyTip(new Date(), discipline);
  const meta = TIP_THEME_META[tip.theme];
  const canOpen = !!tip.detail;
  function toggle() {
    if (!canOpen) return;
    hapticSelection();
    animateNextLayout();
    if (!open) track("daily_tip_opened", { id: tip.id, theme: tip.theme });
    setOpen(!open);
  }
  return (
    <FadeInView delay={53}>
      <TouchableOpacity
        activeOpacity={canOpen ? 0.85 : 1}
        disabled={!canOpen}
        onPress={toggle}
        accessibilityRole={canOpen ? "button" : undefined}
        accessibilityState={canOpen ? { expanded: open } : undefined}
        accessibilityHint={canOpen ? (open ? t("Réduire") : t("En savoir plus")) : undefined}
        className="flex-row gap-3 rounded-card bg-highlight p-5"
      >
        <View className="h-10 w-10 items-center justify-center rounded-full bg-surface">
          <MaterialCommunityIcons name={meta.icon} size={20} color={colors.primary} />
        </View>
        <View className="flex-1 gap-1">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-footnote font-bold uppercase tracking-wide text-primary">
              {t("Conseil du jour")} · {meta.label}
            </Text>
            {canOpen ? <ExpandChevron expanded={open} color={colors.primary} /> : null}
          </View>
          <Text className="text-subhead leading-5 text-text">{tip.text}</Text>
          {open && tip.detail ? (
            <View className="gap-2 pt-1">
              <Text className="text-subhead leading-5 text-muted">{tip.detail}</Text>
              {tip.source ? <Text className="text-footnote italic text-muted">{t("Source : {source}", { source: tip.source })}</Text> : null}
            </View>
          ) : null}
        </View>
      </TouchableOpacity>
    </FadeInView>
  );
}

/** Météo de la prochaine séance : une information qui peut faire déplacer
 * une séance, donc en haut (cf. weather/sessionWeather.ts). */
export function WeatherWarningBanner({
  warning,
}: {
  warning: { icon: string; date: Date; message: string; sessionId?: string; horseId?: string | null };
}) {
  const colors = useThemeColors();
  return (
    <FadeInView delay={54}>
      <TouchableOpacity accessibilityRole="button"
        activeOpacity={0.8}
        onPress={() =>
          router.push({
            pathname: "/(tabs)/planning",
            params: warning.sessionId
              ? { focus: `session-${warning.sessionId}`, ...(warning.horseId ? { horse: warning.horseId } : {}), ts: String(Date.now()) }
              : {},
          })
        }
        className="flex-row items-center gap-3 rounded-card bg-warning/15 p-4"
      >
        <MaterialCommunityIcons
          name={warning.icon as keyof typeof MaterialCommunityIcons.glyphMap}
          size={20}
          color={colors.warning}
          accessibilityElementsHidden
        />
        <Text className="flex-1 text-subhead text-text">
          {t("Séance {when} — {message}.", { when: formatWhen(warning.date).toLowerCase(), message: warning.message })}
        </Text>
        <MaterialCommunityIcons name="chevron-right" size={16} color={colors.textMuted} />
      </TouchableOpacity>
    </FadeInView>
  );
}

/**
 * Notifications : la demande système ne part que d'ici (ou d'un rappel créé,
 * ou de l'écran de bienvenue Premium), sur appui, avec sa raison affichée
 * juste avant — jamais au lancement (cf. scheduleWeeklySummary). Une fois
 * refusées, l'OS ne la réaffiche plus : le bouton mène alors aux réglages.
 */
export function NotificationPrompt({
  state,
  horseName,
  onAnswer,
}: {
  state: NotificationPermissionState | null;
  horseName: string | null;
  onAnswer: (granted: boolean) => void;
}) {
  const colors = useThemeColors();
  return (
    <FadeInView delay={58}>
      {state === "denied" ? (
        <View className={`${CARD} flex-row items-center gap-3`}>
          <MaterialCommunityIcons name="bell-off-outline" size={20} color={colors.textMuted} />
          <Text className="flex-1 text-subhead text-muted">
            {t("Notifications désactivées : tes rappels et ton bilan du dimanche ne s'afficheront pas sur ton téléphone.")}
          </Text>
          <TouchableOpacity accessibilityRole="button" onPress={() => Linking.openSettings().catch(() => {})} activeOpacity={0.7} hitSlop={8}>
            <Text className="text-subhead font-bold text-link">{t("Réglages")}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View className="flex-row items-center gap-3 rounded-card bg-highlight p-4">
          <View className="h-10 w-10 items-center justify-center rounded-full bg-surface">
            <MaterialCommunityIcons name="bell-ring-outline" size={20} color={colors.primary} />
          </View>
          <View className="flex-1 gap-0.5">
            <Text className="text-subhead font-bold text-text">{t("Ne rate rien pour ")}{horseName ?? t("ton cheval")}</Text>
            <Text className="text-subhead text-muted">{t("Ton bilan du dimanche et tes rappels avant chaque soin.")}</Text>
          </View>
          <TouchableOpacity accessibilityRole="button"
            onPress={() =>
              ensureNotificationPermission()
                .then(onAnswer)
                .catch(() => {})
            }
            activeOpacity={0.85}
            className="rounded-full bg-primary px-4 py-2"
          >
            <Text className="text-subhead font-bold text-on-primary">{t("Activer")}</Text>
          </TouchableOpacity>
        </View>
      )}
    </FadeInView>
  );
}

/** Alertes — échéance santé < 14j ou concours < 7j, tous chevaux confondus
 * (cf. horses/alerts.ts) ; rien affiché si aucune ne s'applique. */
export function AlertsCard({ alerts }: { alerts: HorseAlert[] }) {
  const colors = useThemeColors();
  return (
    <FadeInView delay={60}>
      <View className={`${CARD} gap-2`}>
        <View className="flex-row items-center gap-2">
          <MaterialCommunityIcons name="bell-alert-outline" size={16} color={colors.warning} />
          <Text className="text-footnote font-bold uppercase tracking-wide text-warning">{t("À surveiller")}</Text>
        </View>
        {alerts.map((alert) => (
          <TouchableOpacity accessibilityRole="button"
            key={alert.horseId}
            onPress={() =>
              // Consulter l'alerte d'un autre cheval ne change pas le
              // cheval actif : c'était le cas le plus visible du recadrage
              // silencieux (on revenait sur un Accueil qui parlait d'un
              // autre cheval), et les écrans de destination se suffisent
              // désormais à eux-mêmes (cf. app/horse/[id]/index.tsx).
              // Une blessure en cours se suit dans Santé (bouton "Marquer
              // comme rétablie") plutôt que dans la fiche générale.
              router.push(alert.kind === "injury" ? `/horse/${alert.horseId}/sante` : `/horse/${alert.horseId}`)
            }
            activeOpacity={0.7}
            className="flex-row items-center gap-2"
          >
            <MaterialCommunityIcons
              name={alert.kind === "health" ? "heart-pulse" : alert.kind === "injury" ? "bandage" : "trophy-outline"}
              size={16}
              color={alert.kind === "concours" ? colors.accent : colors.warning}
            />
            <Text className="flex-1 text-subhead text-text">
              <Text className="font-semibold">{alert.horseName}</Text> · {alert.message}
            </Text>
            <MaterialCommunityIcons name="chevron-right" size={16} color={colors.textMuted} />
          </TouchableOpacity>
        ))}
      </View>
    </FadeInView>
  );
}

/** Prochainement — les jours suivants seulement (aujourd'hui est au-dessus). */
export function UpcomingCard({ events }: { events: UnifiedEvent[] }) {
  return (
    <>
      <FadeInView delay={140}>
        <View className="mt-1">
          <SectionHeader title={t("Prochainement")} action={{ label: t("Voir tout"), onPress: () => router.push("/(tabs)/planning") }} />
        </View>
      </FadeInView>
      <FadeInView delay={160}>
        <View className={CARD}>
          {events.map((event, i) => {
            const meta = upcomingEventMeta(event);
            const when = formatWhen(event.date, eventTime(event));
            return (
              <TouchableOpacity accessibilityRole="button"
                key={event.id}
                onPress={() => router.push({ pathname: "/(tabs)/planning", params: planningFocusParams(event) })}
                activeOpacity={0.7}
                className={`flex-row items-center gap-3 py-4 ${i > 0 ? "border-t border-border" : ""}`}
              >
                <IconChip name={meta.icon} color={meta.tint} size={36} />
                <View className="flex-1 gap-0.5">
                  <Text className="text-subhead font-semibold text-text">{meta.title}</Text>
                  <Text className="text-subhead text-muted">{when}</Text>
                </View>
                <Text className={`text-footnote font-bold ${meta.tag}`}>{meta.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </FadeInView>
    </>
  );
}

/** Bilan de la semaine — second plan : il ne demande aucune action et ne se
 * périme pas dans la journée. */
export function WeekRecapCard({
  done,
  total,
  streak,
  jokers = 0,
  horseName,
}: {
  done: number;
  total: number;
  streak: number;
  /** Semaines sauvées par un fer porte-bonheur dans la série en cours. */
  jokers?: number;
  horseName: string | null;
}) {
  const colors = useThemeColors();
  return (
    <FadeInView delay={300}>
      <View className={`${CARD} flex-row items-center gap-3`}>
        <CircularProgress
          progress={total > 0 ? done / total : 0}
          size={44}
          strokeWidth={5}
          trackColor={colors.border}
          progressColor={colors.primary}
        >
          <Text maxFontSizeMultiplier={1.3} className="text-caption font-bold text-text">
            {done}/{total}
          </Text>
        </CircularProgress>
        <View className="flex-1 gap-0.5">
          <Text className="text-footnote font-bold uppercase tracking-wide text-muted">{t("Cette semaine")}</Text>
          <Text className="text-footnote leading-[17px] text-text">{weeklyRecapMessage(done, total)}</Text>
          {streak >= 2 ? (
            <View className="flex-row items-center gap-1">
              <StreakIcon name="serie" size={16} color={colors.primary} />
              <Text className="flex-1 text-footnote font-semibold text-primary">
                {streak} {t(" semaines d'affilée avec ")}{horseName ?? t("ton cheval")}
              </Text>
            </View>
          ) : null}
          {streak >= 2 && jokers > 0 ? (
            <View className="flex-row items-center gap-1">
              <StreakIcon name="fer" size={16} color={colors.textMuted} />
              <Text className="flex-1 text-caption text-muted">
                {jokers > 1
                  ? t("Dont {n} semaines sauvées par un fer porte-bonheur", { n: jokers })
                  : t("Dont 1 semaine sauvée par un fer porte-bonheur")}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </FadeInView>
  );
}
