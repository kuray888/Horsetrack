import { useMemo, useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Text } from "@/components/AppText";
import { Screen } from "@/components/Screen";
import { FadeInView } from "@/components/FadeInView";
import { ModalHeader } from "@/components/ModalHeader";
import { CoachMascot } from "@/components/CoachMascot";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { useThemeColors } from "@/theme/ThemeProvider";
import { useHorses } from "@/horses/store";
import { useAgenda } from "@/agenda/store";
import { GOAL_PROGRAM_WEEKS, possibleFocuses } from "@/coach/program";
import { useCoachContext } from "@/coach/useCoachContext";
import { FOCUS_LABEL } from "@/coach/programFocus";
import { isoDate } from "@/coach/facts";
import { hapticTap } from "@/lib/haptics";
import { track } from "@/lib/analytics";
import { useNextBlock } from "@/coach/useNextBlock";
import { useHorsePremium } from "@/subscription/useHorsePremium";
import { openPaywall } from "@/subscription/paywall";
import { LOCALE, t } from "@/i18n";

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

/**
 * « Choisir un programme » (1.4.0) : tous les programmes de plusieurs
 * semaines au même endroit, pour ne plus monter à l'aveugle. Un programme est
 * un plan vers un but ; la semaine, elle, ne dit que les séances de cette
 * semaine. Chaque choix ouvre /program (coach/program.ts), calculé sur
 * l'appareil, sans IA.
 */
export default function ProgramsScreen() {
  const params = useLocalSearchParams<{ horse?: string }>();
  const { horses, selectedHorse } = useHorses();
  const { appointments } = useAgenda();
  const horse = horses.find((h) => h.id === params.horse) ?? selectedHorse ?? null;
  const [now] = useState(() => new Date());
  const next = useNextBlock(horse, now);
  const premium = useHorsePremium(horse);
  const ctx = useCoachContext(horse);
  // Seulement les axes que son terrain, sa discipline et les niveaux permettent.
  const focuses = useMemo(() => (ctx ? possibleFocuses(ctx) : []), [ctx]);
  const nextCompetition = useMemo(() => {
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return horse
      ? (appointments.filter((a) => a.type === "concours" && a.horseId === horse.id && a.date >= today).sort((a, b) => a.date.getTime() - b.date.getTime())[0] ?? null)
      : null;
  }, [appointments, horse, now]);

  function go(choice: string, pathname: "/program" | "/(tabs)/planning", extra: Record<string, string>) {
    hapticTap();
    track("coach_program_chosen", { choice });
    router.push({ pathname, params: { ...extra, ...(pathname === "/program" && horse ? { horse: horse.id } : {}) } } as never);
  }

  return (
    <Screen edges={["top", "bottom"]} header={<ModalHeader title={t("Choisir un programme")} onClose={() => router.back()} />}>
      <FadeInView>
        <View className="flex-row items-center gap-3">
          <CoachMascot size={56} />
          <Text className="flex-1 text-subhead leading-5 text-text">
            {t("Un programme, c'est un plan de plusieurs semaines vers un but : chaque séance est préparée, tu ajustes quand tu veux.")}
          </Text>
        </View>
      </FadeInView>
      {!horse ? (
        <Text className="text-subhead text-muted">{t("Ajoute ton cheval : Gin prépare ses séances.")}</Text>
      ) : (
        <View className="gap-3">
          {next && premium ? (
            <Choice
              icon="calendar-star"
              title={next.kind === "fitness" ? t("Pour toi : remise en forme") : t("Pour toi : progresser sur {focus}", { focus: FOCUS_LABEL(next.focus) })}
              detail={next.reason}
              onPress={() => go(`next_${next.kind}`, "/program", next.kind === "fitness" ? { kind: "fitness" } : { kind: "focus", focus: next.focus })}
            />
          ) : next && next.number > 1 ? (
            // Verrou seulement après un premier bloc : « prochain » n'a pas de
            // sens avant, et le premier choix d'un nouveau venu est gratuit.
            <Choice
              icon="lock-outline"
              title={t("Ton prochain bloc personnalisé")}
              detail={t("Choisi d'après tes séances : l'axe le moins travaillé, jamais deux fois le même. Avec Premium.")}
              onPress={() => {
                hapticTap();
                track("coach_program_chosen", { choice: "next_locked" });
                openPaywall("coach", { feature: "coach_program_next", horseId: horse.id });
              }}
            />
          ) : null}
          <Choice
            icon="heart-pulse"
            title={t("Remise en forme")}
            detail={t("{n} semaines qui montent doucement en durée et en variété, sans échéance.", { n: GOAL_PROGRAM_WEEKS })}
            onPress={() => go("fitness", "/program", { kind: "fitness" })}
          />
          {focuses.map((f) => (
            <Choice
              key={f}
              icon={f === "flat" ? "horse-variant" : f === "obstacles" ? "fence" : f === "groundwork" ? "shoe-print" : "tree-outline"}
              title={t("Progresser : {focus}", { focus: FOCUS_LABEL(f) })}
              detail={t("{n} semaines centrées sur {focus}, la dernière plus légère pour souffler.", { n: GOAL_PROGRAM_WEEKS, focus: FOCUS_LABEL(f) })}
              onPress={() => go(`focus_${f}`, "/program", { kind: "focus", focus: f })}
            />
          ))}
          <Choice
            icon="trophy-outline"
            title={nextCompetition ? t("Préparer le concours du {date}", { date: nextCompetition.date.toLocaleDateString(LOCALE, { day: "numeric", month: "long" }) }) : t("Préparer un concours")}
            detail={nextCompetition ? t("Toutes les séances jusqu'au jour J, et la check-list.") : t("Note la date du concours : Gin prépare tout le planning jusqu'au jour J.")}
            onPress={() =>
              nextCompetition
                ? go("competition", "/program", { kind: "competition", date: isoDate(nextCompetition.date) })
                : go("add_competition", "/(tabs)/planning", { openForm: "concours", ts: String(Date.now()) })
            }
          />
        </View>
      )}
      <Text className="text-footnote text-muted">{t("Un repère préparé par l'app : ton enseignant et ton vétérinaire ont le dernier mot.")}</Text>
    </Screen>
  );
}

function Choice({ icon, title, detail, onPress }: { icon: IconName; title: string; detail: string; onPress: () => void }) {
  const colors = useThemeColors();
  return (
    <TouchableOpacity
      accessibilityRole="button"
      onPress={onPress}
      activeOpacity={0.85}
      className="flex-row items-center gap-3 rounded-card border border-border bg-surface px-4 py-3 shadow-card"
    >
      <MaterialCommunityIcons name={icon} size={24} color={colors.accent} />
      <View className="flex-1">
        <Text className="text-subhead font-semibold text-text">{title}</Text>
        <Text className="text-footnote text-muted" numberOfLines={3}>
          {detail}
        </Text>
      </View>
      <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textMuted} />
    </TouchableOpacity>
  );
}
