import { useMemo } from "react";
import { challengeLine } from "@/progress/challengeText";
import { computeMilestones, nextMilestone, remainingFor, type Milestone } from "@/horses/milestones";
import { monthChallenge, type MonthChallenge } from "@/progress/monthChallenge";
import { TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import { Text } from "@/components/AppText";
import { IconChip } from "@/components/IconChip";
import { PressableCard } from "@/components/PressableCard";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { useTheme, useThemeColors } from "@/theme/ThemeProvider";
import { categoryColorsFor } from "@/theme/palettes";
import { ACTIVITY_META, type Appointment, type JournalEntry } from "@/agenda/store";
import { APPT_META } from "@/agenda/meta";
import type { TrainingSession } from "@/sessions/store";
import { DAY_LABELS, formatDuration } from "@/lib/dateFormat";
import { formatDistance } from "@/rides/rideMath";
import { formatWhen } from "@/today/todayFormat";
import { lastSession, nextCare, weekDays } from "@/today/homeDashboard";
import { t } from "@/i18n";
import type { Horse } from "@/horses/store";
import { WeekCard } from "@/today/components/WeekCard";
import type { WeekNeed } from "@/today/weekNeeds";

function useCategoryColors() {
  const { scheme } = useTheme();
  return categoryColorsFor(scheme);
}

/**
 * Haut de l'Accueil de la charte Indigo Lin : série de la semaine (la jauge
 * « Ta journée avec … » est retirée en 1.3.2, mal comprise ; à retravailler), tuiles « Prochain soin » et « Dernière séance ».
 * Calculs dans today/homeDashboard.ts.
 */
export function HomeDashboard({
  horseId,
  horse,
  weekCard,
  onWeekAction,
  sessions,
  appointments,
  journal,
  streak,
  jokers,
  now,
}: {
  horseId: string;
  horseName: string;
  /** Pour « La semaine de … » (test A/B `home_week_card`). */
  horse: Horse;
  /** Variante « week » du test (cf. useWeekCardVariant). */
  weekCard: boolean;
  onWeekAction: (need: WeekNeed) => void;
  sessions: TrainingSession[];
  appointments: Appointment[];
  journal: JournalEntry[];
  streak: number;
  jokers: number;
  now: Date;
}) {
  const week = useMemo(() => weekDays({ horseId, sessions, appointments, journal, now }), [horseId, sessions, appointments, journal, now]);
  const care = useMemo(() => nextCare({ horseId, appointments, now }), [horseId, appointments, now]);
  const last = useMemo(() => lastSession({ horseId, sessions, now }), [horseId, sessions, now]);
  // Prochain badge, montré avec ce qu'il reste à faire : la fin en vue.
  const nextBadge = useMemo(
    () => nextMilestone(computeMilestones({ horseId, sessions, appointments, journal, now })),
    [horseId, sessions, appointments, journal, now]
  );
  // Défi du mois montré ici : il n'était visible que dans Progression, à trois touchers.
  const challenge = useMemo(() => monthChallenge({ horseId, sessions, appointments, journal, now }), [horseId, sessions, appointments, journal, now]);

  // Test A/B : la semaine du cheval remplace la carte de la série (la série
  // et le défi passent dans son pied). Chaque variante a sa propre clé
  // (cf. CLAUDE.md, NativeWind et shadow-card).
  return (
    <View className="gap-3">
      {weekCard ? (
        <WeekCard
          key="week-card"
          horse={horse}
          sessions={sessions}
          appointments={appointments}
          journal={journal}
          streak={streak}
          jokers={jokers}
          now={now}
          onAction={onWeekAction}
        />
      ) : (
        <StreakWeekCard key="streak-card" horseId={horseId} streak={streak} jokers={jokers} week={week} challenge={challenge} />
      )}
      {nextBadge ? <NextBadgeCard horseId={horseId} badge={nextBadge} /> : null}
      {care || last ? (
        <View className="flex-row gap-3">
          {care ? <CareTile appointment={care.appointment} days={care.days} now={now} /> : null}
          {last ? <LastSessionTile session={last} now={now} /> : null}
        </View>
      ) : null}
    </View>
  );
}

function StreakWeekCard({
  horseId,
  streak,
  jokers,
  week,
  challenge,
}: {
  horseId: string;
  streak: number;
  jokers: number;
  week: ReturnType<typeof weekDays>;
  challenge: MonthChallenge;
}) {
  const colors = useThemeColors();
  const cat = useCategoryColors();
  const title =
    streak === 0
      ? t("Ta série commence cette semaine")
      : streak === 1
        ? t("1 semaine de suite")
        : t("{n} semaines de suite", { n: streak });
  const challengeText = challengeLine(challenge);
  const label = jokers > 0 ? t("{title}, {n} fer(s) porte-bonheur", { title, n: jokers }) : title;
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={() => router.push(`/horse/${horseId}/progression`)}
      className="flex-row items-center gap-3 rounded-card border border-border bg-surface p-4 shadow-card"
      accessibilityRole="button"
      accessibilityLabel={`${label}. ${challengeText}`}
      accessibilityHint={t("Ouvre la progression du cheval")}
    >
      <IconChip name="fire" color={colors.accent} size={44} />
      <View className="flex-1 gap-2">
        <Text className="text-subhead font-bold text-text">{title}</Text>
        <View className="flex-row gap-1">
          {week.map((state, i) => {
            const bg = state === "active" ? colors.accent : state === "rest" ? `${cat.repos}66` : undefined;
            return (
              <View
                key={i}
                className={`h-6 w-6 items-center justify-center rounded-full ${bg ? "" : "bg-highlight"}`}
                style={bg ? { backgroundColor: bg } : undefined}
              >
                <Text className={`text-caption font-bold ${state === "active" ? "text-on-primary" : state === "rest" ? "text-text" : "text-muted"}`}>{DAY_LABELS[i]}</Text>
              </View>
            );
          })}
        </View>
        <Text className={`text-footnote font-semibold ${challenge.tier > 0 ? "text-success" : "text-muted"}`}>{challengeText}</Text>
      </View>
      {jokers > 0 ? (
        <View className="items-center gap-1">
          <MaterialCommunityIcons name="horseshoe" size={20} color={colors.primary} />
          <Text className="text-center text-caption font-bold text-muted">
            {jokers === 1 ? t("1 fer\nporte-bonheur") : t("{n} fers\nporte-bonheur", { n: jokers })}
          </Text>
        </View>
      ) : null}
    </TouchableOpacity>
  );
}

/** Prochain badge à portée, déjà commencé (« 7/10 ») : la fin est en vue. */
function NextBadgeCard({ horseId, badge }: { horseId: string; badge: Milestone }) {
  const colors = useThemeColors();
  const left = remainingFor(badge);
  const hint = left === 1 ? t("Plus qu'un pas !") : t("Plus que {n}", { n: left });
  const pct = Math.round((badge.current / badge.target) * 100);
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={() => router.push(`/horse/${horseId}`)}
      className="gap-2 rounded-card border border-border bg-surface p-4"
      accessibilityRole="button"
      accessibilityLabel={t("Prochain badge : {title}, {current} sur {target}. {hint}", {
        title: badge.title,
        current: badge.current,
        target: badge.target,
        hint,
      })}
    >
      <View className="flex-row items-center gap-3">
        <IconChip name={badge.icon as keyof typeof MaterialCommunityIcons.glyphMap} color={colors.primary} size={36} />
        <View className="flex-1">
          <Text className="text-caption font-bold uppercase tracking-wide text-muted">{t("Prochain badge")}</Text>
          <Text className="text-subhead font-bold text-text">{badge.title}</Text>
        </View>
        <Text className="text-footnote font-semibold text-link">{hint}</Text>
      </View>
      <View className="h-2 overflow-hidden rounded-full bg-highlight">
        <View className="h-2 rounded-full bg-primary" style={{ width: `${Math.max(4, pct)}%` }} />
      </View>
    </TouchableOpacity>
  );
}

function Tile({
  icon,
  color,
  overline,
  title,
  metric,
  detail,
  accessibilityLabel,
}: {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  color: string;
  overline: string;
  title: string;
  metric: string;
  detail: string;
  accessibilityLabel: string;
}) {
  return (
    <View className="flex-1">
      <PressableCard
        onPress={() => router.push("/(tabs)/planning")}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        className="gap-1 rounded-card border border-border bg-surface p-4 shadow-card"
      >
        <IconChip name={icon} color={color} size={36} />
        <Text className="mt-2 text-caption font-bold uppercase tracking-wider text-muted">{overline}</Text>
        <Text className="text-subhead font-semibold text-text" numberOfLines={1}>
          {title}
        </Text>
        <Text className="font-display text-title1" style={{ color }} numberOfLines={1}>
          {metric}
        </Text>
        <Text className="text-caption text-muted" numberOfLines={1}>
          {detail}
        </Text>
      </PressableCard>
    </View>
  );
}

function CareTile({ appointment, days, now }: { appointment: Appointment; days: number; now: Date }) {
  const cat = useCategoryColors();
  const label = APPT_META[appointment.type].label;
  const metric = days === 0 ? t("Auj.") : t("{n} j", { n: days });
  const when = formatWhen(appointment.date, appointment.time || undefined, now);
  return (
    <Tile
      icon="medical-bag"
      color={cat.soin}
      overline={t("Prochain soin")}
      title={label}
      metric={metric}
      detail={appointment.title && appointment.title !== label ? `${when} · ${appointment.title}` : when}
      accessibilityLabel={t("Prochain soin : {label}, {when}", { label, when })}
    />
  );
}

function LastSessionTile({ session, now }: { session: TrainingSession; now: Date }) {
  const cat = useCategoryColors();
  const label = session.customActivityLabel || ACTIVITY_META[session.activityType].label;
  const metric = session.durationMinutes ? formatDuration(session.durationMinutes) : t("Faite");
  const when = formatWhen(session.date, undefined, now);
  const distance = session.ride?.distanceMeters ? formatDistance(session.ride.distanceMeters) : null;
  return (
    <Tile
      icon="horse-variant"
      color={cat.seance}
      overline={t("Dernière séance")}
      title={label}
      metric={metric}
      detail={distance ? `${when} · ${distance}` : when}
      accessibilityLabel={t("Dernière séance : {label}, {when}", { label, when })}
    />
  );
}
