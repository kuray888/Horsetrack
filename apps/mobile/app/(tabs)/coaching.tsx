import { useMemo, useState } from "react";
import { ScrollView, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import { Text } from "@/components/AppText";
import { Screen } from "@/components/Screen";
import { FadeInView } from "@/components/FadeInView";
import { AccentTitle } from "@/components/AccentTitle";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { CoachMascot } from "@/components/CoachMascot";
import { ArenaFigure } from "@/components/ArenaFigure";
import { EmptyStateButton } from "@/components/EmptyStateButton";
import { useToast } from "@/components/Toast";
import { lazyTab } from "@/components/LazyTab";
import { TabTip } from "@/onboarding/components/TabTip";
import { useThemeColors } from "@/theme/ThemeProvider";
import { useHorses } from "@/horses/store";
import { HorseSwitcher } from "@/horses/components/HorseSwitcher";
import { useHorseRights } from "@/horses/useHorseRights";
import { useSessions, type TrainingSession } from "@/sessions/store";
import { CoachWeek } from "../plan-week";
import type { PlannedFromCoach } from "@/coach/components/WeekPlanCard";
import { figureShowcase } from "@/coach/showcase";
import { libraryExercises } from "@/coach/exerciseLibrary";
import { WEEK_COACH_ENABLED } from "@/lib/features";
import { hapticSuccess, hapticTap } from "@/lib/haptics";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";

const CARD = "gap-3 rounded-card border border-border bg-surface p-5 shadow-card";

/**
 * Onglet Coach (1.4.0, au centre de la barre) : tout ce que fait Gin au
 * même endroit — la semaine préparée du cheval actif, une question,
 * les exercices animés et la bibliothèque. Les écrans restent ceux
 * d'avant (CoachWeek de plan-week, coach.tsx, library.tsx) : un seul
 * formulaire par fonction.
 */
function CoachTab() {
  const colors = useThemeColors();
  const toast = useToast();
  const { horses, selectedHorse } = useHorses();
  const { addSession } = useSessions();
  const rights = useHorseRights();
  const horse = selectedHorse ?? horses[0] ?? null;
  const [now] = useState(() => new Date());
  const canPlan = !!horse && (rights.can(horse.id, "manage_sessions") || rights.can(horse.id, "own_sessions"));
  const showcase = useMemo(() => figureShowcase(libraryExercises(), horse?.discipline ?? null, 6), [horse?.discipline]);

  function open(action: string, go: () => void) {
    hapticTap();
    track("coach_tab_action", { action });
    go();
  }

  function planCoach(list: PlannedFromCoach[]) {
    if (!horse || list.length === 0) return;
    for (const [index, p] of list.entries()) {
      addSession(
        {
          horseId: horse.id,
          activityType: p.activityType as TrainingSession["activityType"],
          customActivityLabel: null,
          date: p.date,
          time: "",
          durationMinutes: p.durationMinutes,
          intensity: p.intensity as TrainingSession["intensity"],
          notes: p.notes,
        },
        { source: "coach", batchSize: list.length, batchIndex: index }
      );
    }
    hapticSuccess();
    toast.show(list.length === 1 ? t("1 séance planifiée") : t("{n} séances planifiées", { n: list.length }));
  }

  return (
    <Screen>
      <FadeInView>
        <View className="flex-row items-center gap-3">
          <CoachMascot size={64} />
          <View className="flex-1 gap-1">
            <AccentTitle title={t("Gin, ton coach")} accent={t("coach")} />
            <Text className="text-subhead text-muted">
              {horse ? t("Les séances de {name}, préparées pour vous deux.", { name: horse.name }) : t("Ajoute ton cheval : Gin prépare ses séances.")}
            </Text>
          </View>
        </View>
      </FadeInView>
      <TabTip tab="coaching" />

      {horses.length > 1 ? (
        <FadeInView delay={30}>
          <HorseSwitcher />
        </FadeInView>
      ) : null}

      {/* Demander à Gin : la porte d'entrée la plus visible. */}
      <FadeInView delay={50}>
        <TouchableOpacity
          testID="coach-tab-ask"
          accessibilityRole="button"
          accessibilityLabel={t("Pose ta question à Gin")}
          activeOpacity={0.85}
          onPress={() => open("ask", () => router.push("/coach"))}
          className="flex-row items-center gap-3 rounded-full border border-border bg-surface px-5 py-4 shadow-card"
        >
          <MaterialCommunityIcons name="chat-question-outline" size={24} color={colors.primary} />
          <Text className="flex-1 text-body text-muted">{t("Pose ta question à Gin…")}</Text>
          <MaterialCommunityIcons name="arrow-up-circle" size={28} color={colors.primary} />
        </TouchableOpacity>
      </FadeInView>

      {!horse ? (
        <FadeInView delay={70}>
          <View className={`${CARD} items-center`}>
            <Text className="text-center text-subhead text-text">{t("Gin a besoin de connaître ton cheval pour préparer sa semaine.")}</Text>
            <EmptyStateButton label={t("Ajouter mon cheval")} onPress={() => router.push("/add-horse-modal")} />
          </View>
        </FadeInView>
      ) : WEEK_COACH_ENABLED ? (
        <View className="gap-3">
          <Text className="text-footnote font-bold uppercase tracking-wide text-muted" accessibilityRole="header">
            {t("Sa semaine")}
          </Text>
          <CoachWeek
            key={horse.id}
            horse={horse}
            now={now}
            canPlan={canPlan}
            onPlan={planCoach}
            onAddOne={() => router.navigate({ pathname: "/(tabs)/planning", params: { openForm: "session", ts: String(Date.now()) } })}
            header={false}
          />
        </View>
      ) : null}

      {/* Les exercices s'animent : on le voit avant même d'ouvrir la bibliothèque. */}
      <FadeInView delay={90}>
        <View className="gap-3">
          <View className="flex-row items-center">
            <Text className="flex-1 text-footnote font-bold uppercase tracking-wide text-muted" accessibilityRole="header">
              {t("Exercices animés")}
            </Text>
            <TouchableOpacity accessibilityRole="button" hitSlop={8} onPress={() => open("library", () => router.push("/library"))}>
              <Text className="text-subhead font-semibold text-link">{t("Tout voir")}</Text>
            </TouchableOpacity>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingRight: 16 }}>
            {showcase.map(({ figure, exercise }) => (
              <TouchableOpacity
                key={exercise.id}
                accessibilityRole="button"
                activeOpacity={0.85}
                onPress={() => open("exercise", () => router.push({ pathname: "/library", params: { open: exercise.id } }))}
                className="w-44 gap-2 rounded-card border border-border bg-surface p-3 shadow-card"
              >
                <ArenaFigure figure={figure} compact />
                <Text className="text-subhead font-semibold text-text" numberOfLines={2}>
                  {exercise.title.replace(/\*\*/g, "")}
                </Text>
                <Text className="text-footnote text-muted" numberOfLines={1}>
                  {exercise.sessionTitle}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </FadeInView>
    </Screen>
  );
}

export default lazyTab(CoachTab);
