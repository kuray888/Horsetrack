import { useEffect, useMemo, useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Text } from "@/components/AppText";
import { Screen } from "@/components/Screen";
import { FadeInView } from "@/components/FadeInView";
import { SubScreenHeader } from "@/components/SubScreenHeader";
import { PrimaryButton } from "@/components/onboarding";
import { EmptyStateButton } from "@/components/EmptyStateButton";
import { ReadOnlyNote } from "@/components/ReadOnlyNote";
import { IconChip } from "@/components/IconChip";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { useToast } from "@/components/Toast";
import { useTheme, useThemeColors } from "@/theme/ThemeProvider";
import { categoryColorsFor } from "@/theme/palettes";
import { useHorses } from "@/horses/store";
import { useHorseRights } from "@/horses/useHorseRights";
import { useSessions, type TrainingSession } from "@/sessions/store";
import { ACTIVITY_META } from "@/agenda/store";
import { emptyPlanReason, repeatLastWeek, targetWeekStart, type WeekProposal } from "@/planning/repeatWeek";
import { formatDuration } from "@/lib/dateFormat";
import { hapticSelection, hapticSuccess } from "@/lib/haptics";
import { animateNextLayout } from "@/lib/motion";
import { track } from "@/lib/analytics";
import { LOCALE, t } from "@/i18n";
import { WEEK_COACH_ENABLED } from "@/lib/features";
import { WeekPlanCard, type PlannedFromCoach } from "@/coach/components/WeekPlanCard";
import { ProgramHeroCard } from "@/coach/components/ProgramHeroCard";
import { activeBlock } from "@/coach/programHistory";
import { useProgramBlocks } from "@/coach/programHistoryStore";
import { blockState, blockWeekAt } from "@/coach/programBlock";
import { useCoachContext } from "@/coach/useCoachContext";
import { useHorsePremium } from "@/subscription/useHorsePremium";
import { useSubscription } from "@/subscription/store";
import { useWeekNeedsState } from "@/today/weekNeedsStore";
import { targetFor } from "@/today/weekNeedsState";
import { defaultWeeklyTarget } from "@/today/weekNeeds";
import { resumeWorkPatch } from "@/coach/resumeWork";
import { resumedRecord } from "@/coach/workPause";
import { saveWorkPause, useWorkPauses } from "@/today/checkInStore";

const CARD = "gap-3 rounded-card border border-border bg-surface p-4 shadow-card";

const dayLabel = (d: Date) => {
  const s = d.toLocaleDateString(LOCALE, { weekday: "long", day: "numeric" });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/**
 * « Planifier ma semaine » (1.4.0) : ouvert par la notification du dimanche
 * 19 h (cf. lib/weeklySummaryLogic.ts). Reprend en un toucher les séances de
 * la semaine passée (cf. planning/repeatWeek.ts), toutes cochées, décochables
 * une à une. Ce qui est déjà prévu reste affiché, jamais en double.
 */
export default function PlanWeekScreen() {
  const params = useLocalSearchParams<{ horse?: string }>();
  const toast = useToast();
  const { horses, selectedHorse } = useHorses();
  const { sessions, addSession } = useSessions();
  const rights = useHorseRights();
  const horse = horses.find((h) => h.id === params.horse) ?? selectedHorse ?? horses[0] ?? null;
  const [now] = useState(() => new Date());
  const canPlan = !!horse && (rights.can(horse.id, "manage_sessions") || rights.can(horse.id, "own_sessions"));

  function plan(chosen: WeekProposal[]) {
    if (!horse || chosen.length === 0) return;
    // addSession met la liste à jour par fonction : un appel par séance est sûr,
    // et l'écriture locale se fait une fois, après coup (cf. sessions/store.tsx).
    for (const [index, p] of chosen.entries()) {
      addSession({
        horseId: horse.id,
        activityType: p.activityType as TrainingSession["activityType"],
        customActivityLabel: p.customActivityLabel,
        date: p.date,
        time: p.time,
        durationMinutes: p.durationMinutes,
        intensity: p.intensity as TrainingSession["intensity"],
        notes: "",
      }, { source: "plan_week", batchSize: chosen.length, batchIndex: index });
    }
    hapticSuccess();
    toast.show(chosen.length === 1 ? t("1 séance planifiée") : t("{n} séances planifiées", { n: chosen.length }));
    // Ouvert depuis la notification, l'écran peut n'avoir rien derrière lui.
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/planning");
  }

  // Semaine préparée par le coach (1.4.0) : un toucher pour tout planifier.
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
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/planning");
  }

  function addOne() {
    router.replace({ pathname: "/(tabs)/planning", params: { openForm: "session", ts: String(Date.now()) } });
  }

  if (!horse) {
    return (
      <Screen>
        <SubScreenHeader title={t("Planifier ma semaine")} titleAccent={t("semaine")} />
      </Screen>
    );
  }
  if (WEEK_COACH_ENABLED) {
    return (
      <Screen>
        <CoachWeek horse={horse} now={now} canPlan={canPlan} onPlan={planCoach} onAddOne={addOne} />
      </Screen>
    );
  }
  return (
    <Screen>
      <PlanWeekView horse={horse} sessions={sessions} now={now} canPlan={canPlan} onPlan={plan} onAddOne={addOne} />
    </Screen>
  );
}

/** La semaine préparée par le coach (WEEK_COACH_ENABLED). Aussi dans
 * l'onglet Coach, sans son en-tête (`header={false}`). */
export function CoachWeek({
  horse,
  now,
  canPlan,
  onPlan,
  onAddOne,
  header = true,
  onResumed,
}: {
  header?: boolean;
  /** Après « Il reprend le travail » (onglet Coach : fin de la reprise notée). */
  onResumed?: () => void;
  horse: NonNullable<ReturnType<typeof useHorses>["selectedHorse"]>;
  now: Date;
  canPlan: boolean;
  onPlan: (list: PlannedFromCoach[]) => void;
  onAddOne: () => void;
}) {
  const ctx = useCoachContext(horse);
  const { updateHorse } = useHorses();
  const pauses = useWorkPauses();
  const rights = useHorseRights();
  const canEdit = rights.can(horse.id, "edit_details") && !horse.sharedRole;
  const { isActiveOrTrialing } = useSubscription();
  const horsePremium = useHorsePremium(horse);
  const weekNeeds = useWeekNeedsState();
  const start = useMemo(() => targetWeekStart(now), [now]);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
  const range = `${start.toLocaleDateString(LOCALE, { day: "numeric", month: "long" })} – ${end.toLocaleDateString(LOCALE, { day: "numeric", month: "long" })}`;
  const target = targetFor(weekNeeds, horse.id, defaultWeeklyTarget(horse.workload));
  // Un bloc de programme en cours : SA semaine, jamais un autre plan à côté.
  const blocks = useProgramBlocks();
  const running = activeBlock(blocks, horse.id, now);
  const blockWeek = useMemo(
    () => (running && ctx && blockState(running, ctx, now) === "active" ? blockWeekAt(running, start, ctx.sessions, now) : null),
    [running, ctx, start, now]
  );
  return (
    <>
      {header ? (
        <FadeInView>
          <SubScreenHeader title={t("Planifier ma semaine")} titleAccent={t("semaine")} subtitle={`${horse.name} · ${range}`} />
        </FadeInView>
      ) : null}
      {!canPlan ? (
        <ReadOnlyNote text={t("Seuls le propriétaire et l'équipe autorisée peuvent planifier les séances de ce cheval.")} />
      ) : null}
      {ctx && running && (blockWeek || blockState(running, ctx, now) !== "finished") ? (
        <FadeInView delay={40}>
          <ProgramHeroCard block={running} horse={horse} from="week" />
        </FadeInView>
      ) : ctx ? (
        <FadeInView delay={40}>
          <WeekPlanCard
            horse={horse}
            ctx={ctx}
            weekStart={start}
            target={target}
            isPremium={isActiveOrTrialing}
            detailUnlocked={horsePremium}
            canPlan={canPlan}
            onPlan={onPlan}
            onResume={
              canEdit
                ? () => {
                    track("coach_resume_work", { from: horse.fitnessLevel ?? "injured" });
                    updateHorse(horse.id, { ...horse, ...resumeWorkPatch(horse) });
                    // La reprise est notée ici, d'où qu'on vienne (onglet Coach
                    // ou notification du dimanche) : son programme en dépend.
                    saveWorkPause(horse.id, resumedRecord(pauses[horse.id] ?? null, new Date()));
                    onResumed?.();
                  }
                : undefined
            }
          />
        </FadeInView>
      ) : null}
      {canPlan ? (
        <TouchableOpacity onPress={onAddOne} className="min-h-11 items-center justify-center" accessibilityRole="button">
          <Text className="text-subhead font-semibold text-link">{t("Ajouter une autre séance")}</Text>
        </TouchableOpacity>
      ) : null}
    </>
  );
}

/** Contenu de l'écran, sans store : montré aussi dans horsetrack://dev-preview. */
export function PlanWeekView({
  horse,
  sessions,
  now,
  canPlan,
  onPlan,
  onAddOne,
}: {
  horse: { id: string; name: string };
  sessions: TrainingSession[];
  now: Date;
  canPlan: boolean;
  onPlan: (chosen: WeekProposal[]) => void;
  onAddOne: () => void;
}) {
  const colors = useThemeColors();
  const cat = categoryColorsFor(useTheme().scheme);
  const start = useMemo(() => targetWeekStart(now), [now]);
  const end = useMemo(() => new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7), [start]);

  const proposals = useMemo(() => repeatLastWeek({ horseId: horse.id, sessions, now }), [horse.id, sessions, now]);
  const emptyReason = useMemo(() => emptyPlanReason({ horseId: horse.id, sessions, now }), [horse.id, sessions, now]);
  const planned = useMemo(
    () =>
      sessions
        .filter((s) => s.horseId === horse.id && !s.cancelledAt && s.date >= start && s.date < end && s.activityType !== "repos")
        .sort((a, b) => a.date.getTime() - b.date.getTime()),
    [horse.id, sessions, start, end]
  );
  const [unchecked, setUnchecked] = useState<ReadonlySet<string>>(new Set());
  const chosen = proposals.filter((p) => !unchecked.has(p.sourceId));

  useEffect(() => {
    track("week_plan_viewed", { proposals: proposals.length, planned: planned.length });
    // Une fois à l'ouverture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const range = `${start.toLocaleDateString(LOCALE, { day: "numeric", month: "long" })} – ${new Date(end.getTime() - 86_400_000).toLocaleDateString(LOCALE, { day: "numeric", month: "long" })}`;

  function toggle(id: string) {
    hapticSelection();
    animateNextLayout();
    setUnchecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function planAll() {
    if (chosen.length === 0) return;
    track("week_planned", { count: chosen.length, proposals: proposals.length });
    onPlan(chosen);
  }

  return (
    <>
      <FadeInView>
        <SubScreenHeader title={t("Planifier ma semaine")} titleAccent={t("semaine")} subtitle={`${horse.name} · ${range}`} />
      </FadeInView>

      {!canPlan ? (
        <ReadOnlyNote text={t("Seuls le propriétaire et l'équipe autorisée peuvent planifier les séances de ce cheval.")} />
      ) : proposals.length > 0 ? (
        // Clés différentes : les deux cartes portent shadow-card (cf. CLAUDE.md).
        <FadeInView key="proposals" delay={40}>
          <View className={CARD}>
            <Text className="text-caption font-bold uppercase tracking-wide text-muted">{t("Comme la semaine passée")}</Text>
            {proposals.map((p) => (
              <ProposalRow key={p.sourceId} proposal={p} checked={!unchecked.has(p.sourceId)} color={cat.seance} onToggle={() => toggle(p.sourceId)} />
            ))}
          </View>
        </FadeInView>
      ) : (
        <FadeInView key="empty" delay={40}>
          <View className={`${CARD} items-center`}>
            <IconChip name="calendar-week" color={cat.planning} size={44} />
            <Text className="text-center text-subhead text-text">
              {emptyReason === "planned"
                ? t("Tout est déjà prévu comme la semaine passée.")
                : emptyReason === "past"
                  ? t("Plus rien à reprendre de la semaine passée pour les jours qui restent.")
                  : t("Rien à reprendre de la semaine passée.")}
            </Text>
            <EmptyStateButton label={t("Planifier une séance")} onPress={onAddOne} />
          </View>
        </FadeInView>
      )}

      {planned.length > 0 ? (
        <FadeInView delay={60}>
          <View className={CARD}>
            <Text className="text-caption font-bold uppercase tracking-wide text-muted">{t("Déjà prévu")}</Text>
            {planned.map((s) => (
              <View key={s.id} className="flex-row items-center gap-3" accessible accessibilityLabel={`${dayLabel(s.date)}, ${s.customActivityLabel || ACTIVITY_META[s.activityType].label}`}>
                <MaterialCommunityIcons name={s.completed ? "check-circle" : "calendar-check"} size={20} color={s.completed ? colors.success : colors.textMuted} />
                <Text className="flex-1 text-subhead text-text">
                  {dayLabel(s.date)} · {s.customActivityLabel || ACTIVITY_META[s.activityType].label}
                </Text>
                {s.time ? <Text className="text-footnote text-muted">{s.time}</Text> : null}
              </View>
            ))}
          </View>
        </FadeInView>
      ) : null}

      {canPlan && proposals.length > 0 ? (
        <FadeInView delay={80}>
          <View className="gap-3">
            <PrimaryButton
              label={chosen.length === 1 ? t("Planifier 1 séance") : t("Planifier {n} séances", { n: chosen.length })}
              onPress={planAll}
              disabled={chosen.length === 0}
            />
            <TouchableOpacity onPress={onAddOne} className="min-h-11 items-center justify-center" accessibilityRole="button">
              <Text className="text-subhead font-semibold text-link">{t("Ajouter une autre séance")}</Text>
            </TouchableOpacity>
          </View>
        </FadeInView>
      ) : null}
    </>
  );
}

function ProposalRow({ proposal, checked, color, onToggle }: { proposal: WeekProposal; checked: boolean; color: string; onToggle: () => void }) {
  const colors = useThemeColors();
  const meta = ACTIVITY_META[proposal.activityType as TrainingSession["activityType"]];
  const label = proposal.customActivityLabel || meta?.label || proposal.activityType;
  const detail = [proposal.time, proposal.durationMinutes ? formatDuration(proposal.durationMinutes) : null].filter(Boolean).join(" · ");
  return (
    <TouchableOpacity
      onPress={onToggle}
      activeOpacity={0.8}
      className="flex-row items-center gap-3"
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={`${dayLabel(proposal.date)}, ${label}${detail ? `, ${detail}` : ""}`}
    >
      <IconChip name={meta?.icon ?? "horse-variant"} color={color} size={40} />
      <View className="flex-1">
        <Text className="text-subhead font-semibold text-text">{dayLabel(proposal.date)}</Text>
        <Text className="text-footnote text-muted" numberOfLines={1}>
          {detail ? `${label} · ${detail}` : label}
        </Text>
      </View>
      <MaterialCommunityIcons name={checked ? "checkbox-marked-circle" : "checkbox-blank-circle-outline"} size={28} color={checked ? colors.primary : colors.border} />
    </TouchableOpacity>
  );
}
