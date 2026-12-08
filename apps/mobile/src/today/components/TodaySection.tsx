import { TouchableOpacity, View } from "react-native";
import { IconChip } from "@/components/IconChip";
import { Text } from "@/components/AppText";
import { router } from "expo-router";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { FadeInView } from "@/components/FadeInView";
import { DoneCheckbox, IconButton, sessionCheckboxLabel } from "@/components/IconButton";
import { useThemeColors } from "@/theme/ThemeProvider";
import type { TrainingSession } from "@/sessions/store";
import { eventTime, planningFocusParams, type UnifiedEvent } from "@/planning/unifiedEvents";
import type { HorseAlert } from "@/horses/alerts";
import { formatWhen, todayEmptyHint } from "@/today/todayFormat";
import { upcomingEventMeta } from "@/today/upcomingEventMeta";
import { t } from "@/i18n";
import { SectionHeader } from "@/components/SectionHeader";

const CARD = "rounded-card bg-surface p-5 shadow-card";

/** Ouvre le formulaire de séance du Planning. `ts` rend chaque demande
 * unique (cf. planning.tsx, qui reste monté entre deux visites). */
function planSession() {
  router.push({ pathname: "/(tabs)/planning", params: { openForm: "session", ts: String(Date.now()) } });
}

/**
 * « Aujourd'hui » — en tête de l'écran, juste sous l'en-tête et les bannières
 * de sauvegarde : c'est le seul bloc où l'on agit au quotidien (une séance se
 * coche d'ici). Chaque événement n'apparaît qu'ici, jamais aussi dans
 * « Prochainement » (cf. useTodayOverview). « Planifier une séance » vit dans
 * cette carte : c'est là qu'on se demande quoi faire aujourd'hui.
 */
export function TodaySection({
  todayEvents,
  alerts,
  nextEvent,
  partnerToday,
  onToggleDone,
}: {
  todayEvents: UnifiedEvent[];
  alerts: HorseAlert[];
  nextEvent: UnifiedEvent | null;
  /** Prénom de la demi-pension si c'est son jour (cf. horse/[id]/demi-pension.tsx). */
  partnerToday: string | null;
  onToggleDone: (session: TrainingSession) => void;
}) {
  const colors = useThemeColors();
  const emptyHint = todayEmptyHint(
    alerts.length,
    nextEvent ? { when: formatWhen(nextEvent.date), title: upcomingEventMeta(nextEvent).title } : null,
  );
  return (
    <>
      <FadeInView delay={60}>
        <SectionHeader title={t("Aujourd'hui")} action={{ label: t("Voir le planning"), onPress: () => router.push("/(tabs)/planning") }} />
        {partnerToday ? (
          <View className="mt-1 flex-row items-center gap-2">
            <MaterialCommunityIcons name="account-heart-outline" size={16} color={colors.accent} />
            <Text className="text-subhead font-semibold text-link">{t("C'est le jour de {name}", { name: partnerToday })}</Text>
          </View>
        ) : null}
      </FadeInView>

      <FadeInView delay={80}>
        {todayEvents.length === 0 ? (
          // Carte vide courte (décision du 2026-12-08) : une phrase, une
          // information au plus, un seul bouton. La séance en direct reste
          // dans le « + », à sa place fixe.
          <View className={`${CARD} gap-3`}>
            <View className="gap-1">
              <Text className="text-subhead font-semibold text-text">{t("Rien de prévu aujourd'hui.")}</Text>
              {emptyHint ? <Text className="text-subhead text-muted">{emptyHint}</Text> : null}
            </View>
            <TouchableOpacity accessibilityRole="button"
              activeOpacity={0.7}
              onPress={planSession}
              className="flex-row items-center gap-3 border-t border-border pt-3"
            >
              <IconChip name="plus" color={colors.primary} size={36} />
              <Text className="text-subhead font-semibold text-primary">{t("Planifier une séance")}</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View className={CARD}>
            {todayEvents.map((event, i) => {
              const meta = upcomingEventMeta(event);
              const time = eventTime(event);
              const session = event.kind === "session" ? event.session : null;
              return (
                <View
                  key={event.id}
                  className={`flex-row items-center gap-2 py-2 ${i > 0 ? "border-t border-border" : ""}`}
                >
                  <TouchableOpacity accessibilityRole="button"
                    onPress={() => router.push({ pathname: "/(tabs)/planning", params: planningFocusParams(event) })}
                    activeOpacity={0.7}
                    className="flex-1 flex-row items-center gap-3"
                  >
                    <IconChip name={meta.icon} color={meta.tint} size={36} />
                    <View className="flex-1 gap-1 py-1">
                      <Text
                        className={`text-subhead font-semibold ${session?.completed ? "text-muted line-through" : "text-text"}`}
                      >
                        {meta.title}
                      </Text>
                      <Text className="text-footnote text-muted">{time ? `${meta.label} · ${time}` : meta.label}</Text>
                    </View>
                  </TouchableOpacity>
                  {session && !session.completed ? (
                    // Démarrer la séance prévue en direct : le chrono et le
                    // GPS la complètent (cochée, durée réelle, parcours).
                    <IconButton
                      onPress={() => router.push({ pathname: "/ride", params: { sessionId: session.id } })}
                      accessibilityLabel={t("Démarrer {title} en direct", { title: meta.title })}
                    >
                      <View className="h-8 w-8 items-center justify-center rounded-full bg-primary">
                        <MaterialCommunityIcons name="play" size={20} color={colors.textOnPrimary} />
                      </View>
                    </IconButton>
                  ) : null}
                  {session ? (
                    // Même case à cocher que les cartes du Planning (cf.
                    // SessionCard) : un seul geste pour « c'est fait »,
                    // partout dans l'app.
                    <DoneCheckbox
                      checked={session.completed}
                      onToggle={() => onToggleDone(session)}
                      accessibilityLabel={sessionCheckboxLabel(session.completed)}
                    />
                  ) : (
                    <Text className={`text-footnote font-bold ${meta.tag}`}>{meta.label}</Text>
                  )}
                </View>
              );
            })}
            <TouchableOpacity accessibilityRole="button"
              activeOpacity={0.7}
              onPress={planSession}
              className="flex-row items-center gap-3 border-t border-border pt-3"
            >
              <IconChip name="plus" color={colors.primary} size={36} />
              <Text className="text-subhead font-semibold text-primary">{t("Planifier une séance")}</Text>
            </TouchableOpacity>
            {/* Une séance prévue a déjà son bouton lecture : la ligne
                « Démarrer en direct » faisait doublon. Elle reste pour une
                journée sans séance à démarrer (rendez-vous seuls, ou tout
                est déjà fait). */}
            {todayEvents.some((e) => e.kind === "session" && !e.session.completed) ? null : (
              <TouchableOpacity
                accessibilityRole="button"
                activeOpacity={0.7}
                onPress={() => router.push("/ride")}
                className="mt-3 flex-row items-center gap-3 border-t border-border pt-3"
              >
                <IconChip name="play-circle-outline" color={colors.primary} size={36} />
                <Text className="text-subhead font-semibold text-primary">{t("Démarrer une séance en direct")}</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </FadeInView>
    </>
  );
}
