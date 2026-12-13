import { useMemo, useState } from "react";
import { Animated, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import { Text } from "@/components/AppText";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { CircularProgress } from "@/components/CircularProgress";
import { Skeleton } from "@/components/Skeleton";
import { withAlpha } from "@/components/IconChip";
import { useThemeColors } from "@/theme/ThemeProvider";
import { usePressScale } from "@/hooks/usePressScale";
import { useCoachContext } from "@/coach/useCoachContext";
import { blockSessionMarks, heroShowsDoneToday, blockWeeksView, programNow, type MarkedSession } from "@/coach/programBlock";
import { sessionWhy } from "@/coach/sessionWhy";
import { useAutoAdapt } from "@/coach/useAutoAdapt";
import { isFirstProgram, type ProgramBlock } from "@/coach/programHistory";
import { useProgramBlocks } from "@/coach/programHistoryStore";
import { FOCUS_LABEL, goalTitle } from "@/coach/programFocus";
import { GOAL_PROGRAM_WEEKS } from "@/coach/program";
import type { Recommendation } from "@/coach/useRecommendedProgram";
import { addDays } from "@/coach/facts";
import { SESSION_TYPE_INFO } from "@/coach/exerciseLibrary";
import { SESSION_META } from "@/lib/sessionContent";
import { useSessions } from "@/sessions/store";
import type { Horse } from "@/horses/store";
import { useHorsePremium } from "@/subscription/useHorsePremium";
import { openPaywall } from "@/subscription/paywall";
import { programDetailUnlocked } from "@/subscription/freeTier";
import { hapticTap } from "@/lib/haptics";
import { track } from "@/lib/analytics";
import { LOCALE, t } from "@/i18n";

/** « Je n'ai que 20 min ». */
const SHORT_SESSION_MIN = 20;

const INTENSITY = { LOW: () => t("légère"), MEDIUM: () => t("modérée"), HIGH: () => t("soutenue") } as const;

const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const longDay = (d: Date) => d.toLocaleDateString(LOCALE, { weekday: "long", day: "numeric", month: "long" });

/**
 * « Ton programme » (décision du 2026-12-13) : LA carte d'un programme en
 * cours, la même sur l'Accueil, l'onglet Coach, « Planifier ma semaine » et
 * l'écran du programme. Où il en est (anneau), la prochaine séance en grand,
 * UN gros bouton, et la semaine en 7 pastilles. Le bouton ne mène jamais à un
 * paywall : sans le détail Premium, il démarre la séance en direct (gratuite).
 * La séance d'un autre jour peut se faire aujourd'hui, revérifiée avec les
 * règles d'aujourd'hui (programNow) ; jamais deux séances le même jour.
 */
export function ProgramHeroCard({
  block,
  horse,
  from,
  showOpen = true,
  now: nowProp,
  previewPremium,
}: {
  block: ProgramBlock;
  horse: Horse;
  /** Pour l'analyse : où la carte est montrée. */
  from: "home" | "coach" | "week" | "program";
  /** « Voir tout le programme » (pas sur l'écran du programme lui-même). */
  showOpen?: boolean;
  /** Maintenant, donné par l'écran (l'Accueil le renouvelle au retour dans l'app). */
  now?: Date;
  /** Aperçu de développement seulement (app/dev-block.tsx) : voir la version Premium. */
  previewPremium?: boolean;
}) {
  const colors = useThemeColors();
  const ctx = useCoachContext(horse);
  const horsePremium = useHorsePremium(horse);
  const premium = (__DEV__ && previewPremium) || horsePremium;
  const { sessions } = useSessions();
  const history = useProgramBlocks();
  const [mounted] = useState(() => new Date());
  const now = nowProp ?? mounted;
  const p = useMemo(() => (ctx ? programNow(block, ctx, now) : null), [block, ctx, now]);
  const { scale, onPressIn, onPressOut } = usePressScale();
  // Semaine qui n'atteindra plus la moitié : la suivante s'ajuste toute seule (Premium).
  useAutoAdapt(block, horse, ctx, horsePremium, now);

  if (!p) return <Skeleton width="100%" height={300} radius={26} />;

  const kind = block.kind === "fitness" ? "fitness" : "focus";
  const title = goalTitle(kind, block.focus, horse.name);
  const next = p.next;
  const canStart = !!next && p.todayCheck !== null && p.todayCheck.status !== "skip";
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  // La séance du planning de ce jour (mise par « Tout ajouter au planning ») : la cocher plutôt qu'en créer une autre.
  const planned = next
    ? (sessions.find((s) => s.horseId === horse.id && !s.completed && !s.cancelledAt && sameDay(s.date, today) && s.activityType === SESSION_TYPE_INFO[next.type].activity) ?? null)
    : null;
  const onPrimary = colors.textOnPrimary;
  // « Pourquoi cette séance » : tiré du programme (coach/sessionWhy.ts).
  const why = next
    ? sessionWhy({
        type: next.type,
        retest: next.retest,
        firstOfWeek: blockSessionMarks(block, [], now).find((m) => m.week === next.week)?.date.getTime() === next.date.getTime(),
        phase: blockWeeksView(block)[next.week - 1]?.phase ?? { id: "base", goal: "" },
        focus: block.focus,
        skill: block.skill,
      }) || null
    : null;
  // Semaine 1 détaillée pour tous ; la suite avec Premium (subscription/freeTier.ts).
  const detail = !!next && programDetailUnlocked({ premium, week: next.week, firstProgram: isFirstProgram(history, block.id) });

  function openProgram() {
    hapticTap();
    track("coach_program_entry", { from: `hero_${from}` });
    router.push({ pathname: "/program", params: { block: block.id } });
  }

  function start(shortMin?: number) {
    if (!next || !canStart) return;
    hapticTap();
    const guided = detail && next.exerciseIds.length > 0;
    track("program_session_started", { from, guided, today: p!.nextIsToday, premium, week: next.week, short: !!shortMin });
    if (guided) {
      track("guided_session_from_program", { type: next.type });
      router.push({
        pathname: "/guided-session",
        params: { ids: next.exerciseIds.join(","), horseId: horse.id, min: String(Math.min(shortMin ?? Infinity, p!.todayMinutes ?? next.durationMin)), ...(planned ? { sessionId: planned.id } : {}) },
      });
      return;
    }
    // Gratuit : la séance en direct, gratuite pour tous (jamais un paywall au gros bouton).
    router.push({ pathname: "/ride", params: planned ? { sessionId: planned.id } : {} });
  }

  const dayLabel = !next
    ? null
    : p.nextIsToday
      ? t("Aujourd'hui")
      : p.startsOn && next.week === 1 && p.done === 0
        ? t("Première séance · {day}", { day: longDay(next.date) })
        : t("Prévue {day}", { day: longDay(next.date) });

  return (
    <View
      key="program-hero"
      className="gap-4 rounded-card bg-primary p-5 shadow-card"
    >
      {/* En-tête : où il en est, et l'accès au programme entier. */}
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={t("{title}, semaine {week} sur {total}, séances faites : {done} sur {planned}. Voir tout le programme", {
          title,
          week: p.week,
          total: p.total,
          done: p.done,
          planned: p.planned,
        })}
        disabled={!showOpen}
        onPress={openProgram}
        className="flex-row items-center gap-4"
      >
        <CircularProgress progress={p.planned ? p.done / p.planned : 0} size={60} strokeWidth={6} trackColor={withAlpha(onPrimary, 0.22)} progressColor={onPrimary}>
          <Text className="font-display text-title3 text-on-primary">{p.done}</Text>
          <Text className="-mt-1 text-caption text-on-primary" style={{ opacity: 0.8 }}>
            {t("sur {n}", { n: p.planned })}
          </Text>
        </CircularProgress>
        <View className="flex-1 gap-1">
          <Text className="text-caption font-bold uppercase tracking-wide text-on-primary" style={{ opacity: 0.8 }}>
            {t("Ton programme · semaine {week} sur {total}", { week: p.week, total: p.total })}
          </Text>
          <Text className="text-body font-semibold text-on-primary" numberOfLines={2}>
            {title}
          </Text>
          <Text className="text-footnote text-on-primary" style={{ opacity: 0.8 }}>
            {t("séances faites")}
          </Text>
        </View>
        {showOpen ? <MaterialCommunityIcons name="chevron-right" size={24} color={onPrimary} /> : null}
      </TouchableOpacity>

      <View className="h-px" style={{ backgroundColor: withAlpha(onPrimary, 0.18) }} />

      {/* La prochaine séance, en grand. */}
      {p.state === "paused" ? (
        <Status icon="medical-bag" color={onPrimary} text={t("En pause : {name} est blessé, en soins ou au repos. Le vétérinaire décide de la reprise.", { name: horse.name })} />
      ) : !next ? (
        <Status icon="calendar-check" color={onPrimary} text={t("Toutes les séances du programme sont passées : le bilan arrive à sa fin.")} />
      ) : (
        <View className="gap-1">
          <Text className="text-caption font-bold uppercase tracking-wide text-on-primary" style={{ opacity: 0.8 }}>
            {heroShowsDoneToday(p) ? t("Séance du jour faite · ensuite") : dayLabel}
          </Text>
          <Text className="font-display text-title1 text-on-primary" accessibilityRole="header">
            {SESSION_META[next.type].title}
          </Text>
          <View className="flex-row flex-wrap items-center gap-2">
            <Pill icon="timer-outline" color={onPrimary} label={t("{n} min", { n: p.todayMinutes ?? next.durationMin })} />
            <Pill icon="speedometer-slow" color={onPrimary} label={INTENSITY[next.intensity]()} />
            {next.exerciseIds.length ? <Pill icon="format-list-numbered" color={onPrimary} label={t("{n} exercices", { n: next.exerciseIds.length })} /> : null}
          </View>
          {why ? (
            <Text className="pt-1 text-footnote text-on-primary" style={{ opacity: 0.85 }}>
              {why}
            </Text>
          ) : null}
        </View>
      )}

      {/* L'ajustement automatique dit en une phrase, sans reproche. */}
      {block.heldAfterWeek && (block.heldAfterWeek === p.week || block.heldAfterWeek === p.week - 1) && p.state === "active" ? (
        <Status
          icon="tune-variant"
          color={onPrimary}
          text={
            block.heldReason === "hard"
              ? block.heldAfterWeek === p.week
                ? t("Semaine jugée dure : la prochaine reprend la même étape, en douceur.")
                : t("Après une semaine jugée dure, celle-ci reprend la même étape, en douceur.")
              : block.heldAfterWeek === p.week
                ? t("Semaine plus calme : la prochaine reprend la même étape, en douceur.")
                : t("Après une semaine plus calme, celle-ci reprend la même étape, en douceur.")
          }
        />
      ) : null}

      {p.todayCheck && p.todayCheck.status !== "ok" ? (
        <View className="flex-row items-start gap-2 rounded-field p-3" style={{ backgroundColor: withAlpha(onPrimary, 0.12) }}>
          <MaterialCommunityIcons name={p.todayCheck.status === "skip" ? "medical-bag" : "feather"} size={16} color={onPrimary} />
          <Text className="flex-1 text-footnote text-on-primary">
            {p.todayCheck.status === "skip" ? t("Pas aujourd'hui : {reason}", { reason: p.todayCheck.reason }) : t("En plus léger aujourd'hui : {reason}", { reason: p.todayCheck.reason })}
          </Text>
        </View>
      ) : null}

      {canStart ? (
        <View className="gap-2">
          <Animated.View style={{ transform: [{ scale }] }}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={detail ? t("Commencer la séance, pas à pas") : t("Commencer la séance en direct")}
              testID="program-hero-start"
              onPress={() => start()}
              onPressIn={onPressIn}
              onPressOut={onPressOut}
              activeOpacity={0.9}
              className="min-h-[54px] flex-row items-center justify-center gap-2 rounded-full bg-surface px-6"
            >
              <MaterialCommunityIcons name="play" size={24} color={colors.primary} />
              <Text className="text-body font-bold text-primary">
                {p.nextIsToday ? t("Commencer la séance") : t("La faire aujourd'hui")}
              </Text>
            </TouchableOpacity>
          </Animated.View>
          {detail && (p.todayMinutes ?? next!.durationMin) > SHORT_SESSION_MIN ? (
            // « Je n'ai que 20 min » : la même séance, resserrée (fitStepsToLimit), règles intactes.
            <TouchableOpacity accessibilityRole="button" onPress={() => start(SHORT_SESSION_MIN)} className="min-h-11 flex-row items-center justify-center gap-2" testID="program-hero-short">
              <MaterialCommunityIcons name="timer-sand" size={16} color={onPrimary} />
              <Text className="text-footnote font-semibold text-on-primary">{t("Je n'ai que {n} min", { n: SHORT_SESSION_MIN })}</Text>
            </TouchableOpacity>
          ) : null}
          {!detail ? (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={t("{label}, avec Premium", { label: t("Les exercices pas à pas") })}
              onPress={() => {
                hapticTap();
                openPaywall("coach", { feature: "coach_program_block", horseId: horse.id });
              }}
              className="min-h-11 flex-row items-center justify-center gap-2"
            >
              <MaterialCommunityIcons name="lock-outline" size={16} color={onPrimary} />
              <Text className="text-footnote font-semibold text-on-primary">{t("Les exercices pas à pas : Premium")}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      {/* Rien à faire aujourd'hui : un repos vaut une séance, on le dit simplement. */}
      {p.state === "active" && next && !canStart && !p.doneToday && p.todayCheck === null ? (
        <Status icon="weather-night" color={onPrimary} text={t("Rien de prévu aujourd'hui : profitez du repos. La séance vous attend {day}.", { day: next.date.toLocaleDateString(LOCALE, { weekday: "long" }) })} />
      ) : null}

      <WeekDots sessions={p.weekSessions} weekStart={p.weekStart} today={today} next={next} color={onPrimary} ink={colors.primary} />
    </View>
  );
}

function Pill({ icon, label, color }: { icon: "timer-outline" | "speedometer-slow" | "format-list-numbered"; label: string; color: string }) {
  return (
    <View className="flex-row items-center gap-1 rounded-full px-3 py-1" style={{ backgroundColor: withAlpha(color, 0.14) }}>
      <MaterialCommunityIcons name={icon} size={16} color={color} />
      <Text className="text-footnote font-semibold text-on-primary">{label}</Text>
    </View>
  );
}

function Status({ icon, text, color }: { icon: "medical-bag" | "calendar-check" | "weather-night" | "tune-variant"; text: string; color: string }) {
  return (
    <View className="flex-row items-start gap-3">
      <MaterialCommunityIcons name={icon} size={24} color={color} />
      <Text className="flex-1 text-subhead text-on-primary">{text}</Text>
    </View>
  );
}

/** La semaine en 7 pastilles : faite (coche), prochaine (anneau), prévue
 * (point), sans séance (vide). Une séance passée sans être faite reste
 * neutre : jamais un reproche. */
function WeekDots({ sessions, weekStart, today, next, color, ink }: { sessions: MarkedSession[]; weekStart: Date; today: Date; next: MarkedSession | null; color: string; ink: string }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const done = sessions.filter((s) => s.mark === "done").length;
  return (
    <View
      className="flex-row justify-between"
      accessible
      accessibilityLabel={t("Cette semaine, séances faites : {done} sur {planned}", { done, planned: sessions.length })}
    >
      {days.map((d) => {
        const s = sessions.find((x) => sameDay(x.date, d)) ?? null;
        const isNext = !!next && !!s && sameDay(next.date, d);
        const isToday = sameDay(d, today);
        return (
          <View key={d.getTime()} className="items-center gap-1">
            <Text className="text-caption font-semibold text-on-primary" style={{ opacity: isToday ? 1 : 0.7 }}>
              {d.toLocaleDateString(LOCALE, { weekday: "narrow" }).toUpperCase()}
            </Text>
            <View
              className="h-8 w-8 items-center justify-center rounded-full"
              style={{
                backgroundColor: s?.mark === "done" ? color : "transparent",
                borderWidth: isNext ? 2 : s ? 1 : 0,
                borderColor: isNext ? color : withAlpha(color, 0.45),
              }}
            >
              {s?.mark === "done" ? (
                <MaterialCommunityIcons name="check" size={16} color={ink} />
              ) : s ? (
                <View className="h-2 w-2 rounded-full" style={{ backgroundColor: withAlpha(color, isNext ? 1 : 0.6) }} />
              ) : (
                <View className="h-1 w-1 rounded-full" style={{ backgroundColor: withAlpha(color, 0.35) }} />
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/**
 * Pas encore de programme : LE programme conseillé (useRecommendedProgram),
 * au même endroit et du même dessin que « Ton programme » qui le remplacera.
 * Un bouton (voir le programme), un lien (en choisir un autre).
 */
export function ProgramInviteCard({
  horse,
  recommendation,
  onOpen,
  onChoose,
}: {
  horse: { name: string };
  recommendation: Recommendation;
  onOpen: () => void;
  onChoose: () => void;
}) {
  const colors = useThemeColors();
  const { scale, onPressIn, onPressOut } = usePressScale();
  const onPrimary = colors.textOnPrimary;
  const p = recommendation.program;
  const title = p.kind === "fitness" ? t("Remise en forme") : p.kind === "competition" ? t("Préparer un concours") : t("Progresser : {focus}", { focus: FOCUS_LABEL(p.focus) });
  const detail =
    recommendation.reason ??
    (p.kind === "fitness"
      ? t("{n} semaines qui montent doucement en durée et en variété, sans échéance.", { n: GOAL_PROGRAM_WEEKS })
      : p.kind === "competition"
        ? t("Toutes les séances jusqu'au jour J, et la check-list.")
        : t("{n} semaines centrées sur {focus}, la dernière plus légère pour souffler.", { n: GOAL_PROGRAM_WEEKS, focus: FOCUS_LABEL(p.focus) }));
  return (
    <View key="program-invite" className="gap-4 rounded-card bg-primary p-5 shadow-card">
      <View className="gap-1">
        <View className="flex-row items-center gap-1">
          <MaterialCommunityIcons name={recommendation.personal ? "star-four-points" : "star-outline"} size={16} color={onPrimary} />
          <Text className="text-caption font-bold uppercase tracking-wide text-on-primary" style={{ opacity: 0.8 }}>
            {recommendation.personal ? t("Choisi pour {name}, d'après ses séances", { name: horse.name }) : t("Conseillé pour {name}", { name: horse.name })}
          </Text>
        </View>
        <Text className="font-display text-title1 text-on-primary" accessibilityRole="header">
          {title}
        </Text>
        <Text className="text-subhead text-on-primary" style={{ opacity: 0.85 }}>
          {detail}
        </Text>
      </View>
      {p.kind !== "competition" ? (
        <View className="flex-row flex-wrap items-center gap-2">
          <Pill icon="timer-outline" color={onPrimary} label={t("{n} semaines", { n: GOAL_PROGRAM_WEEKS })} />
          <Pill icon="format-list-numbered" color={onPrimary} label={t("Chaque séance pas à pas")} />
        </View>
      ) : null}
      <Animated.View style={{ transform: [{ scale }] }}>
        <TouchableOpacity
          accessibilityRole="button"
          testID="program-invite-open"
          onPress={() => {
            hapticTap();
            onOpen();
          }}
          onPressIn={onPressIn}
          onPressOut={onPressOut}
          activeOpacity={0.9}
          className="min-h-[54px] flex-row items-center justify-center gap-2 rounded-full bg-surface px-6"
        >
          <Text className="text-body font-bold text-primary">{t("Voir ce programme")}</Text>
          <MaterialCommunityIcons name="arrow-right" size={20} color={colors.primary} />
        </TouchableOpacity>
      </Animated.View>
      <TouchableOpacity accessibilityRole="button" onPress={onChoose} className="min-h-11 items-center justify-center">
        <Text className="text-subhead font-semibold text-on-primary">{t("Choisir un autre programme")}</Text>
      </TouchableOpacity>
    </View>
  );
}
