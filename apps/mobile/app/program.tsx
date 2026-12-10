import { useEffect, useMemo, useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Text } from "@/components/AppText";
import { Screen } from "@/components/Screen";
import { FadeInView } from "@/components/FadeInView";
import { ModalHeader } from "@/components/ModalHeader";
import { CoachMascot } from "@/components/CoachMascot";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { PrimaryButton } from "@/components/onboarding";
import { ReadOnlyNote } from "@/components/ReadOnlyNote";
import { useToast } from "@/components/Toast";
import { useThemeColors } from "@/theme/ThemeProvider";
import { useHorses } from "@/horses/store";
import { useHorseRights } from "@/horses/useHorseRights";
import { useSessions, type TrainingSession } from "@/sessions/store";
import { useSubscription } from "@/subscription/store";
import { openPaywall } from "@/subscription/paywall";
import { useCoachContext } from "@/coach/useCoachContext";
import { useCoachAvailabilityState } from "@/coach/availabilityStore";
import { availabilityFor } from "@/coach/availability";
import { useWeekNeedsState } from "@/today/weekNeedsStore";
import { targetFor } from "@/today/weekNeedsState";
import { defaultWeeklyTarget } from "@/today/weekNeeds";
import { GOAL_PROGRAM_WEEKS, PROGRAM_FOCUSES, buildProgram, checklistReminders, type ProgramFocus, type ProgramWeek } from "@/coach/program";
import { cancelChecklistReminders, hasChecklistReminders, scheduleChecklistReminders } from "@/lib/notifications";
import { isoDate } from "@/coach/facts";
import { FOCUS_LABEL } from "@/coach/programFocus";
import { blockOptionsFor } from "@/coach/programHistory";
import { recordProgramBlock, useProgramBlocks, useProgramBlocksReady } from "@/coach/programHistoryStore";
import { plannedSessionFromSuggestion } from "@/coach/suggestion";
import { exerciseById } from "@/coach/exerciseLibrary";
import { SESSION_META } from "@/lib/sessionContent";
import { formatDate } from "@/lib/dateFormat";
import { hapticSuccess } from "@/lib/haptics";
import { track } from "@/lib/analytics";
import { LOCALE, t } from "@/i18n";

const CARD = "gap-3 rounded-card border border-border bg-surface p-5 shadow-card";
const INTENSITY = { LOW: t("légère"), MEDIUM: t("modérée"), HIGH: t("soutenue") } as const;

const programMonday = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));

const dayName = (d: Date) => {
  const s = d.toLocaleDateString(LOCALE, { weekday: "short", day: "numeric" });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/**
 * Programme de plusieurs semaines (1.4.0, coach/program.ts) : préparer un
 * concours (`kind=competition&date=AAAA-MM-JJ`) ou reprendre après un arrêt
 * (`kind=reprise&weeks=N`). Toutes les semaines, jour par jour, et la
 * check-list du concours. Gratuit : les jours, les types et la check-list ;
 * Premium : les exercices de chaque séance et « Tout ajouter au planning ».
 */
export default function ProgramScreen() {
  const colors = useThemeColors();
  const toast = useToast();
  const params = useLocalSearchParams<{ horse?: string; kind?: string; date?: string; weeks?: string; elapsed?: string; focus?: string }>();
  const { horses, selectedHorse } = useHorses();
  const horse = horses.find((h) => h.id === params.horse) ?? selectedHorse ?? null;
  const ctx = useCoachContext(horse);
  const rights = useHorseRights();
  const { sessions, addSession } = useSessions();
  const { isActiveOrTrialing } = useSubscription();
  const { availability: allAvailability } = useCoachAvailabilityState();
  const weekNeeds = useWeekNeedsState();
  const blocks = useProgramBlocks();
  const blocksReady = useProgramBlocksReady();
  const kind = params.kind === "reprise" || params.kind === "fitness" || params.kind === "focus" ? params.kind : "competition";
  const focus: ProgramFocus = PROGRAM_FOCUSES.find((f) => f === params.focus) ?? "flat";
  const competitionDate = useMemo(() => {
    const [y, m, d] = (params.date ?? "").split("-").map(Number);
    return y && m && d ? new Date(y, m - 1, d) : null;
  }, [params.date]);
  const canPlan = !!horse && (rights.can(horse.id, "manage_sessions") || rights.can(horse.id, "own_sessions"));
  const [added, setAdded] = useState(false);
  // Rappels de la check-list : demandés ici, par concours et par cheval.
  const remindKey = horse && competitionDate ? `${horse.id}:${isoDate(competitionDate)}` : null;
  const [reminding, setReminding] = useState(false);
  useEffect(() => {
    if (!remindKey) return;
    let live = true;
    void hasChecklistReminders(remindKey).then((on) => live && setReminding(on));
    return () => {
      live = false;
    };
  }, [remindKey]);

  async function toggleReminders() {
    if (!remindKey || !horse || program?.status !== "ok") return;
    if (reminding) {
      await cancelChecklistReminders(remindKey);
      setReminding(false);
      track("competition_checklist_reminders", { on: false });
      return;
    }
    const n = await scheduleChecklistReminders(remindKey, checklistReminders(program.checklist, horse.name, new Date()));
    setReminding(n > 0);
    track("competition_checklist_reminders", { on: n > 0, count: n });
    if (n > 0) {
      hapticSuccess();
      toast.show(n === 1 ? t("1 rappel programmé") : t("{n} rappels programmés", { n }));
    } else toast.show(t("Autorise les notifications pour recevoir les rappels."));
  }

  const hasCtx = !!ctx;
  const compTime = competitionDate?.getTime() ?? null;
  const horseId = horse?.id ?? null;
  const program = useMemo(() => {
    if (!horse || !ctx || !blocksReady) return null;
    const a = availabilityFor(allAvailability, horse.id);
    const availability = { ...a, target: targetFor(weekNeeds, horse.id, defaultWeeklyTarget(horse.workload)) };
    if (kind === "competition") return competitionDate ? buildProgram(ctx, { kind, competitionDate, availability }) : null;
    // Le rang du bloc et les exercices du précédent : un bloc ne ressemble pas au dernier.
    const monday = new Date(ctx.now.getFullYear(), ctx.now.getMonth(), ctx.now.getDate() - ((ctx.now.getDay() + 6) % 7));
    if (kind === "fitness") return buildProgram(ctx, { kind, weeks: Number(params.weeks) || GOAL_PROGRAM_WEEKS, availability, ...blockOptionsFor(blocks, horse.id, monday) });
    if (kind === "focus") return buildProgram(ctx, { kind, focus, weeks: Number(params.weeks) || GOAL_PROGRAM_WEEKS, availability, ...blockOptionsFor(blocks, horse.id, monday) });
    return buildProgram({ ...ctx, horse: { ...ctx.horse, fitnessLevel: "REOPENING" } }, { kind, weeks: Number(params.weeks) || 2, elapsedWeeks: Number(params.elapsed) || 0, availability });
    // Calculé une fois à l'ouverture : planifier ne doit pas tout recalculer sous les yeux.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [horseId, hasCtx, blocksReady, kind, focus, compTime, params.weeks, params.elapsed]);

  const blockIndex = horse && (kind === "fitness" || kind === "focus") ? blockOptionsFor(blocks, horse.id, programMonday(new Date())).blockIndex : 0;
  const all = program?.status === "ok" ? program.weeks.flatMap((w) => w.days.filter((d) => d.kind === "session")) : [];

  useEffect(() => {
    if (program?.status === "ok") track("coach_program_viewed", { kind, weeks: program.weeks.length, sessions: all.length, premium: isActiveOrTrialing });
    // Une fois à l'ouverture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [program?.status]);

  function addAll() {
    if (!horse || program?.status !== "ok") return;
    if (!isActiveOrTrialing) {
      openPaywall("coach", { feature: "coach_program", horseId: horse.id });
      return;
    }
    const list = all
      .map((d) => (d.kind === "session" ? plannedSessionFromSuggestion(d.suggestion) : null))
      .filter((p): p is NonNullable<typeof p> => !!p)
      // Jamais en double avec une séance déjà notée ce jour-là.
      .filter((p) => !sessions.some((s) => s.horseId === horse.id && !s.cancelledAt && s.date.toDateString() === p.date.toDateString()));
    for (const [index, p] of list.entries()) {
      addSession(
        { horseId: horse.id, activityType: p.activityType as TrainingSession["activityType"], customActivityLabel: null, date: p.date, time: "", durationMinutes: p.durationMinutes, intensity: p.intensity as TrainingSession["intensity"], notes: p.notes },
        { source: "coach", batchSize: list.length, batchIndex: index }
      );
    }
    hapticSuccess();
    setAdded(true);
    track("coach_program_planned", { kind, count: list.length, block: blockIndex + 1 });
    if (program?.status === "ok" && (kind === "fitness" || kind === "focus")) {
      const first = program.weeks[0].weekStart;
      recordProgramBlock({
        id: `${horse.id}:${kind}:${kind === "focus" ? focus : "all"}:${isoDate(first)}`,
        horseId: horse.id,
        kind,
        ...(kind === "focus" ? { focus } : {}),
        startedAt: isoDate(first),
        weeks: program.weeks.length,
        exerciseIds: all.flatMap((d) => (d.kind === "session" ? d.suggestion.exerciseIds : [])),
      });
    }
    toast.show(list.length === 1 ? t("1 séance planifiée") : t("{n} séances planifiées", { n: list.length }));
  }

  const name = horse?.name ?? t("ton cheval");
  const title =
    kind === "competition" && competitionDate
      ? t("Concours du {date}", { date: competitionDate.toLocaleDateString(LOCALE, { day: "numeric", month: "long" }) })
      : kind === "fitness"
        ? t("Remise en forme de {name}", { name })
        : kind === "focus"
          ? t("Progresser : {focus}", { focus: FOCUS_LABEL(focus) })
          : t("Reprise de {name}", { name });

  return (
    <Screen edges={["top", "bottom"]} header={<ModalHeader title={title} titleAccent={kind === "competition" || kind === "focus" ? null : name} onClose={() => router.back()} />}>
      {!horse ? (
        <View className={`${CARD} items-center`}>
          <CoachMascot size={56} />
          <Text className="text-center text-subhead text-text">{t("Ajoute ton cheval : Gin prépare ses séances.")}</Text>
        </View>
      ) : !program ? null : program.status !== "ok" ? (
        <View className={`${CARD} items-center`}>
          <MaterialCommunityIcons name="medical-bag" size={28} color={colors.accent} />
          <Text className="text-center text-subhead text-text">{program.reason}</Text>
        </View>
      ) : (
        <>
          <FadeInView>
            <View className="flex-row items-center gap-3">
              <CoachMascot size={56} talkKey={kind} />
              <Text className="flex-1 text-subhead leading-5 text-text">
                {kind === "competition"
                  ? t("{n} semaines pour arriver prêts au concours. Chaque séance est préparée, tu ajustes quand tu veux.", { n: program.weeks.length - 1 })
                  : kind === "fitness"
                    ? t("{n} semaines pour remettre {name} en forme, sans échéance : de plus en plus de durée et de variété, puis une semaine de souffle.", { n: program.weeks.length, name })
                    : kind === "focus"
                      ? t("{n} semaines pour progresser sur {focus} avec {name}. Chaque séance est préparée, tu ajustes quand tu veux.", { n: program.weeks.length, focus: FOCUS_LABEL(focus), name })
                      : t("{n} semaines pour reprendre en douceur, avec une séance à pied chaque semaine pour retrouver la confiance.", { n: program.weeks.length })}
              </Text>
            </View>
          </FadeInView>

          {blockIndex > 0 ? (
            <Text className="text-footnote text-muted">
              {t("Bloc {n} : des exercices renouvelés et des séances un peu plus longues que le bloc précédent.", { n: blockIndex + 1 })}
            </Text>
          ) : null}

          {program.checklist.length > 0 ? (
            <FadeInView delay={30}>
              <View className={CARD}>
                <Text className="text-footnote font-bold uppercase tracking-wide text-muted" accessibilityRole="header">
                  {t("À ne pas oublier")}
                </Text>
                {program.checklist.some((i) => !i.past) ? (
                  <TouchableOpacity
                    accessibilityRole="switch"
                    accessibilityState={{ checked: reminding }}
                    onPress={() => void toggleReminders()}
                    testID="program-checklist-reminders"
                    className="min-h-11 flex-row items-center gap-2"
                  >
                    <MaterialCommunityIcons name={reminding ? "bell-check" : "bell-outline"} size={20} color={colors.primary} />
                    <Text className="flex-1 text-subhead font-semibold text-link">
                      {reminding ? t("Rappels programmés · les retirer") : t("Me rappeler chaque étape à 9 h")}
                    </Text>
                  </TouchableOpacity>
                ) : null}
                {program.checklist.map((item) => (
                  <View key={item.id} className="flex-row items-start gap-3" style={{ opacity: item.past ? 0.5 : 1 }}>
                    {/* Passée ne veut pas dire faite : on le dit, sans la cocher. */}
                    <MaterialCommunityIcons name={item.past ? "calendar-remove-outline" : "calendar-alert"} size={20} color={item.past ? colors.textMuted : colors.accent} />
                    <View className="flex-1">
                      <Text className="text-footnote font-semibold text-muted">
                        {item.past ? t("{date} · déjà passé", { date: formatDate(item.date) }) : formatDate(item.date)}
                      </Text>
                      <Text className="text-subhead text-text">{item.text}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </FadeInView>
          ) : null}

          {program.weeks.map((w, i) => (
            <FadeInView key={w.weekStart.getTime()} delay={Math.min(60 + i * 20, 200)}>
              <WeekBlock week={w} detailed={isActiveOrTrialing} />
            </FadeInView>
          ))}

          {!canPlan ? (
            <ReadOnlyNote text={t("Seuls le propriétaire et l'équipe autorisée peuvent planifier les séances de ce cheval.")} />
          ) : all.length > 0 ? (
            <PrimaryButton
              label={added ? t("Ajouté au planning") : isActiveOrTrialing ? t("Tout ajouter au planning ({n} séances)", { n: all.length }) : t("Tout ajouter au planning avec Premium")}
              onPress={addAll}
              disabled={added}
              testID="program-add-all"
            />
          ) : null}
          <Text className="text-footnote text-muted">{t("Un repère préparé par l'app : ton enseignant et ton vétérinaire ont le dernier mot.")}</Text>
        </>
      )}
    </Screen>
  );
}

function WeekBlock({ week, detailed }: { week: ProgramWeek; detailed: boolean }) {
  const colors = useThemeColors();
  const [open, setOpen] = useState<number | null>(null);
  const shown = week.days.filter((d) => d.kind === "session" || d.kind === "competition");
  return (
    <View className={CARD}>
      <View className="gap-1">
        <Text className="text-footnote font-bold uppercase tracking-wide text-muted">
          {t("Semaine du {date}", { date: week.weekStart.toLocaleDateString(LOCALE, { day: "numeric", month: "short" }) })}
        </Text>
        <Text className="font-display text-title3 text-text">{week.phase.title}</Text>
        <Text className="text-subhead text-muted">{week.phase.goal}</Text>
      </View>
      {(() => {
        // Ce qui est déjà au planning compte : on le dit plutôt que « rien ».
        const planned = week.days.filter((d) => d.kind === "planned").length;
        if (planned > 0)
          return (
            <Text className="text-subhead text-muted">
              {planned === 1 ? t("1 séance déjà au planning cette semaine.") : t("{n} séances déjà au planning cette semaine.", { n: planned })}
            </Text>
          );
        return shown.length === 0 ? <Text className="text-subhead text-muted">{t("Pas de séance à préparer cette semaine.")}</Text> : null;
      })()}
      {shown.map((d) => {
        if (d.kind === "competition")
          return (
            <View key={d.date.getTime()} className="flex-row items-center gap-3">
              <MaterialCommunityIcons name="trophy-outline" size={20} color={colors.accent} />
              <Text className="flex-1 text-subhead font-semibold text-text">
                {dayName(d.date)} · {t("Concours")}
              </Text>
            </View>
          );
        if (d.kind !== "session" || !d.suggestion.sessionType) return null;
        const s = d.suggestion;
        const isOpen = open === d.date.getTime();
        const exercises = s.exerciseIds.map((id) => exerciseById(id)).filter((e): e is NonNullable<typeof e> => !!e);
        return (
          <TouchableOpacity
            key={d.date.getTime()}
            accessibilityRole="button"
            accessibilityState={{ expanded: isOpen }}
            onPress={() => setOpen(isOpen ? null : d.date.getTime())}
            className="gap-2"
          >
            <View className="flex-row items-center gap-3">
              <MaterialCommunityIcons name={s.sessionType === "TRAVAIL_A_PIED" ? "shoe-print" : "horse-variant"} size={20} color={colors.primary} />
              <Text className="flex-1 text-subhead text-text">
                {dayName(d.date)} · {SESSION_META[s.sessionType!].title}
              </Text>
              <Text className="text-footnote text-muted">
                {s.durationMin} min · {INTENSITY[s.intensity]}
              </Text>
            </View>
            {isOpen ? (
              detailed ? (
                exercises.map((e) => (
                  <Text key={e.id} className="pl-8 text-footnote text-text">
                    • {e.title.replace(/\*\*/g, "")}
                  </Text>
                ))
              ) : (
                <Text className="pl-8 text-footnote text-muted">{t("Les exercices de chaque séance sont dans Premium.")}</Text>
              )
            ) : null}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}
