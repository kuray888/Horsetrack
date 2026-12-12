import { TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import { Text } from "@/components/AppText";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { useThemeColors } from "@/theme/ThemeProvider";
import { SESSION_META } from "@/lib/sessionContent";
import { formatDuration } from "@/lib/dateFormat";
import { hapticTap } from "@/lib/haptics";
import { track } from "@/lib/analytics";
import { openPaywall } from "@/subscription/paywall";
import type { CoachContext } from "@/coach/facts";
import { goalTitle } from "@/coach/programFocus";
import type { ProgramBlock } from "@/coach/programHistory";
import { blockSessionCheck, type BlockWeekNow } from "@/coach/programBlock";
import { LOCALE, t } from "@/i18n";

const CARD = "gap-3 rounded-card border border-border bg-surface p-4 shadow-card";

const dayLabel = (d: Date) => {
  const s = d.toLocaleDateString(LOCALE, { weekday: "long", day: "numeric" });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/**
 * « Sa semaine » quand un bloc de programme est en cours : les séances de
 * CETTE semaine du bloc (jamais un autre plan à côté), faites ou à venir,
 * revérifiées avec les règles du jour, et la prochaine à suivre pas à pas.
 */
export function BlockWeekCard({
  block,
  week,
  horse,
  ctx,
  detailUnlocked,
}: {
  block: ProgramBlock;
  week: BlockWeekNow;
  horse: { id: string; name: string };
  ctx: CoachContext;
  /** Exercices et « Suivre pas à pas » : Premium du cavalier ou du propriétaire. */
  detailUnlocked: boolean;
}) {
  const colors = useThemeColors();
  const kind = block.kind === "fitness" ? "fitness" : "focus";
  const next = week.next;
  const verdict = next ? blockSessionCheck(next, ctx) : null;

  function openBlock() {
    hapticTap();
    track("coach_program_entry", { from: "week" });
    router.push({ pathname: "/program", params: { block: block.id } });
  }

  function follow() {
    if (!next) return;
    hapticTap();
    if (!detailUnlocked) {
      openPaywall("coach", { feature: "coach_program_block", horseId: horse.id });
      return;
    }
    track("guided_session_from_program", { type: next.type });
    router.push({ pathname: "/guided-session", params: { ids: next.exerciseIds.join(","), horseId: horse.id, min: String(verdict?.status === "lighter" ? Math.min(next.durationMin, verdict.maxDurationMin) : next.durationMin) } });
  }

  return (
    <View className={CARD}>
      <TouchableOpacity accessibilityRole="button" onPress={openBlock} className="flex-row items-center gap-2">
        <View className="flex-1 gap-1">
          <Text className="text-caption font-bold uppercase tracking-wide text-muted">
            {t("Semaine {week} sur {total} de son programme", { week: week.index, total: week.total })}
          </Text>
          <Text className="text-subhead font-semibold text-text">
            {goalTitle(kind, block.focus, horse.name)} · {week.phase.title}
          </Text>
        </View>
        <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textMuted} />
      </TouchableOpacity>

      {week.sessions.map((s) => {
        const isNext = next?.date.getTime() === s.date.getTime();
        return (
          <View key={s.date.getTime()} className="flex-row items-center gap-3" accessibilityLabel={s.done ? t("{day}, fait", { day: dayLabel(s.date) }) : undefined}>
            <MaterialCommunityIcons
              name={s.done ? "check-circle" : isNext ? "arrow-right-circle" : "circle-outline"}
              size={20}
              color={s.done ? colors.success : isNext ? colors.primary : colors.textMuted}
            />
            <Text className={`flex-1 text-subhead ${isNext ? "font-semibold text-text" : s.done ? "text-muted" : "text-text"}`}>
              {dayLabel(s.date)} · {SESSION_META[s.type].title}
            </Text>
            <Text className="text-footnote text-muted">{formatDuration(s.durationMin)}</Text>
          </View>
        );
      })}

      {next && verdict && verdict.status !== "ok" ? (
        <Text className="text-footnote text-text">
          {verdict.status === "skip" ? t("Pas cette séance : {reason}", { reason: verdict.reason }) : t("En plus léger : {reason}", { reason: verdict.reason })}
        </Text>
      ) : null}

      {next && verdict?.status !== "skip" ? (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={detailUnlocked ? t("Suivre pas à pas") : t("{label}, avec Premium", { label: t("Suivre pas à pas") })}
          onPress={follow}
          className="min-h-11 flex-row items-center justify-center gap-2 rounded-full bg-primary px-5"
        >
          <MaterialCommunityIcons name={detailUnlocked ? "headphones" : "lock-outline"} size={20} color={colors.textOnPrimary} />
          <Text className="text-subhead font-semibold text-on-primary">{t("Suivre pas à pas")}</Text>
        </TouchableOpacity>
      ) : !next ? (
        <Text className="text-footnote text-muted">{t("Les séances de cette semaine sont passées : la suite arrive lundi.")}</Text>
      ) : null}
    </View>
  );
}
