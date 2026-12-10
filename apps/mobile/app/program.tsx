import { useEffect, useMemo, useState } from "react";
import { Alert, TouchableOpacity, View } from "react-native";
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
import { openPaywall } from "@/subscription/paywall";
import { useHorsePremium } from "@/subscription/useHorsePremium";
import { useCoachContext } from "@/coach/useCoachContext";
import { useCoachAvailabilityState } from "@/coach/availabilityStore";
import { availabilityFor } from "@/coach/availability";
import { setWeeklyTarget, useWeekNeedsState } from "@/today/weekNeedsStore";
import { targetFor } from "@/today/weekNeedsState";
import { defaultWeeklyTarget } from "@/today/weekNeeds";
import { GOAL_PROGRAM_WEEKS, GOAL_WEEK_CHOICES, PROGRAM_FOCUSES, buildProgram, checklistReminders, type ProgramFocus } from "@/coach/program";
import { cancelChecklistReminders, hasChecklistReminders, scheduleChecklistReminders } from "@/lib/notifications";
import { isoDate } from "@/coach/facts";
import { FOCUS_LABEL, goalTitle } from "@/coach/programFocus";
import { activeBlock, blockOptionsFor, type ProgramBlock } from "@/coach/programHistory";
import { recordProgramBlock, useProgramBlocks, useProgramBlocksReady } from "@/coach/programHistoryStore";
import { adaptBlock, blockProgress, blockState, blockSummary, blockWeeksView, programWeeksView, snapshotBlock, type SessionView, type WeekView } from "@/coach/programBlock";
import { useNextBlock } from "@/coach/useNextBlock";
import { exerciseById, SESSION_TYPE_INFO } from "@/coach/exerciseLibrary";
import { SESSION_META } from "@/lib/sessionContent";
import { formatDate } from "@/lib/dateFormat";
import { hapticSelection, hapticSuccess, hapticTap } from "@/lib/haptics";
import { track } from "@/lib/analytics";
import { LOCALE, t } from "@/i18n";

const CARD = "gap-3 rounded-card border border-border bg-surface p-5 shadow-card";
const INTENSITY = { LOW: t("légère"), MEDIUM: t("modérée"), HIGH: t("soutenue") } as const;

const programMonday = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));

const dayName = (d: Date) => {
  const s = d.toLocaleDateString(LOCALE, { weekday: "short", day: "numeric" });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/** La séance du planning tirée d'une séance de programme. */
function plannedFromView(s: SessionView, title: string) {
  const lines = s.exerciseIds
    .map((id) => exerciseById(id))
    .filter((e): e is NonNullable<typeof e> => !!e)
    .map((e) => `• ${e.title.replace(/\*\*/g, "")}`);
  return {
    date: s.date,
    activityType: SESSION_TYPE_INFO[s.type].activity as TrainingSession["activityType"],
    durationMinutes: s.durationMin,
    intensity: s.intensity.toLowerCase() as TrainingSession["intensity"],
    notes: [t("Programme : {title}", { title }), ...lines].join("\n"),
  };
}

/**
 * Programme de plusieurs semaines (1.4.0, coach/program.ts) :
 * - nouveau programme : `kind=competition&date=…`, `kind=reprise&weeks=N`,
 *   `kind=fitness` ou `kind=focus&focus=…` ;
 * - bloc commencé : `block=<id>` (coach/programBlock.ts), montré tel qu'il a
 *   été commencé, avec où on en est, l'adaptation de la suite et le bilan.
 * Gratuit : les jours, les types, la check-list, commencer un bloc et le
 * suivre. Premium (le sien, ou celui du propriétaire d'un cheval partagé) :
 * les exercices, « Suivre pas à pas », tout ajouter au planning, 4 ou 8
 * semaines, adapter la suite, le bilan détaillé et le prochain bloc
 * personnalisé. Verrous d'affichage : tout est calculé sur l'appareil.
 */
export default function ProgramScreen() {
  const colors = useThemeColors();
  const toast = useToast();
  const params = useLocalSearchParams<{ horse?: string; kind?: string; date?: string; weeks?: string; elapsed?: string; focus?: string; block?: string }>();
  const { horses, selectedHorse } = useHorses();
  const blocks = useProgramBlocks();
  const blocksReady = useProgramBlocksReady();
  const openedBlock = params.block ? (blocks.find((b) => b.id === params.block) ?? null) : null;
  const horse = horses.find((h) => h.id === (openedBlock?.horseId ?? params.horse)) ?? selectedHorse ?? null;
  const ctx = useCoachContext(horse);
  const rights = useHorseRights();
  const { sessions, addSession } = useSessions();
  const premium = useHorsePremium(horse);
  const { availability: allAvailability } = useCoachAvailabilityState();
  const weekNeeds = useWeekNeedsState();
  const kind = params.kind === "reprise" || params.kind === "fitness" || params.kind === "focus" ? params.kind : "competition";
  const isGoal = kind === "fitness" || kind === "focus";
  const focus: ProgramFocus = PROGRAM_FOCUSES.find((f) => f === params.focus) ?? "flat";
  const [weeksChoice, setWeeksChoice] = useState<number>(GOAL_PROGRAM_WEEKS);
  const competitionDate = useMemo(() => {
    const [y, m, d] = (params.date ?? "").split("-").map(Number);
    return y && m && d ? new Date(y, m - 1, d) : null;
  }, [params.date]);
  const canPlan = !!horse && (rights.can(horse.id, "manage_sessions") || rights.can(horse.id, "own_sessions"));
  const [added, setAdded] = useState(false);
  const [now] = useState(() => new Date());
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

  const availability = useMemo(() => {
    if (!horse) return null;
    const a = availabilityFor(allAvailability, horse.id);
    return { ...a, target: targetFor(weekNeeds, horse.id, defaultWeeklyTarget(horse.workload)) };
  }, [horse, allAvailability, weekNeeds]);

  const hasCtx = !!ctx;
  const compTime = competitionDate?.getTime() ?? null;
  const horseId = horse?.id ?? null;
  const target = availability?.target ?? null;
  const program = useMemo(() => {
    if (params.block || !horse || !ctx || !blocksReady || !availability) return null;
    if (kind === "competition") return competitionDate ? buildProgram(ctx, { kind, competitionDate, availability }) : null;
    // Le rang du bloc et les exercices du précédent : un bloc ne ressemble pas au dernier.
    const options = blockOptionsFor(blocks, horse.id, programMonday(ctx.now));
    if (kind === "fitness") return buildProgram(ctx, { kind, weeks: weeksChoice, availability, ...options });
    if (kind === "focus") return buildProgram(ctx, { kind, focus, weeks: weeksChoice, availability, ...options });
    return buildProgram({ ...ctx, horse: { ...ctx.horse, fitnessLevel: "REOPENING" } }, { kind, weeks: Number(params.weeks) || 2, elapsedWeeks: Number(params.elapsed) || 0, availability });
    // Calculé à l'ouverture, puis seulement quand la longueur ou le rythme
    // changent : planifier ne doit pas tout recalculer sous les yeux.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [horseId, hasCtx, blocksReady, kind, focus, compTime, weeksChoice, target, params.weeks, params.elapsed, params.block]);

  const blockIndex = horse && isGoal ? blockOptionsFor(blocks, horse.id, programMonday(now)).blockIndex : 0;
  const weeksView: WeekView[] = openedBlock ? blockWeeksView(openedBlock) : program?.status === "ok" ? programWeeksView(program) : [];
  const allSessions = weeksView.flatMap((w) => w.sessions);
  const running = horse ? activeBlock(blocks, horse.id, now) : null;

  useEffect(() => {
    if (program?.status === "ok") track("coach_program_viewed", { kind, weeks: program.weeks.length, sessions: allSessions.length, premium });
    // Une fois par programme calculé.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [program]);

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

  function lock(feature: string) {
    openPaywall("coach", { feature, horseId: horse?.id });
  }

  /** Ajoute au planning les séances à venir, jamais en double avec une séance déjà notée ce jour-là. */
  function addToPlanning(list: SessionView[], title: string): number {
    if (!horse) return 0;
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const items = list
      .filter((s) => s.date >= today)
      .map((s) => plannedFromView(s, title))
      .filter((p) => !sessions.some((s) => s.horseId === horse.id && !s.cancelledAt && s.date.toDateString() === p.date.toDateString()));
    for (const [index, p] of items.entries()) {
      addSession({ horseId: horse.id, customActivityLabel: null, time: "", ...p }, { source: "coach", batchSize: items.length, batchIndex: index });
    }
    return items.length;
  }

  /** Commencer un bloc (gratuit) ; avec les séances au planning (Premium). */
  function start(withSessions: boolean) {
    if (!horse || program?.status !== "ok" || !isGoal) return;
    if (withSessions && !premium) return lock("coach_program");
    const go = () => {
      if (running) recordProgramBlock({ ...running, status: "abandoned" });
      const options = blockOptionsFor(blocks, horse.id, programMonday(now));
      const block = snapshotBlock(program, { horseId: horse.id, kind, focus: kind === "focus" ? focus : undefined, ...options });
      recordProgramBlock(block);
      const count = withSessions ? addToPlanning(allSessions, goalTitle(kind, focus, horse.name)) : 0;
      hapticSuccess();
      setAdded(true);
      track("program_block_started", { kind, focus: kind === "focus" ? focus : null, weeks: block.weeks, block: options.blockIndex + 1, with_sessions: withSessions, premium });
      toast.show(withSessions ? (count === 1 ? t("Bloc commencé · 1 séance planifiée") : t("Bloc commencé · {n} séances planifiées", { n: count })) : t("Bloc commencé : tu le retrouves dans l'onglet Coach."));
      router.replace({ pathname: "/program", params: { block: block.id } });
    };
    if (running) {
      Alert.alert(t("Remplacer le bloc en cours ?"), t("Un seul bloc à la fois : celui en cours s'arrête, ses séances déjà au planning restent."), [
        { text: t("Annuler"), style: "cancel" },
        { text: t("Remplacer"), style: "destructive", onPress: go },
      ]);
    } else go();
  }

  /** Concours et reprise : tout ajouter au planning (Premium), comme avant. */
  function addAll() {
    if (!horse || program?.status !== "ok") return;
    if (!premium) return lock("coach_program");
    const title = kind === "competition" ? t("Préparation du concours") : t("Reprise de {name}", { name: horse.name });
    const count = addToPlanning(allSessions, title);
    hapticSuccess();
    setAdded(true);
    track("coach_program_planned", { kind, count });
    toast.show(count === 1 ? t("1 séance planifiée") : t("{n} séances planifiées", { n: count }));
  }

  function chooseWeeks(n: number) {
    if (n !== GOAL_PROGRAM_WEEKS && !premium) return lock("coach_program_length");
    hapticSelection();
    setWeeksChoice(n);
  }

  function changeTarget(delta: number) {
    if (!horse || target === null) return;
    const next = Math.max(1, Math.min(7, target + delta));
    if (next === target) return;
    hapticSelection();
    setWeeklyTarget(horse.id, next);
  }

  const name = horse?.name ?? t("ton cheval");
  if (openedBlock && horse && ctx && availability) {
    return <BlockScreen block={openedBlock} horse={horse} ctx={ctx} availability={availability} premium={premium} canPlan={canPlan} now={now} addToPlanning={addToPlanning} lock={lock} />;
  }

  const title =
    kind === "competition" && competitionDate
      ? t("Concours du {date}", { date: competitionDate.toLocaleDateString(LOCALE, { day: "numeric", month: "long" }) })
      : isGoal
        ? goalTitle(kind, focus, name)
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

          {blockIndex > 0 && isGoal ? (
            <Text className="text-footnote text-muted">
              {t("Bloc {n} : des exercices renouvelés et des séances un peu plus longues que le bloc précédent.", { n: blockIndex + 1 })}
            </Text>
          ) : null}

          {/* Réglages du programme : le rythme (objectif « Bouger ») et, sans échéance, la longueur. */}
          <View className={CARD}>
            {target !== null ? (
              <View className="flex-row items-center gap-3" accessibilityRole="adjustable" accessibilityLabel={t("Séances par semaine : {n}", { n: target })}
                accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
                onAccessibilityAction={(e) => changeTarget(e.nativeEvent.actionName === "increment" ? 1 : -1)}>
                <Text className="flex-1 text-subhead text-text">{t("Séances par semaine : {n}", { n: target })}</Text>
                <Stepper icon="minus" label={t("Une séance de moins")} onPress={() => changeTarget(-1)} />
                <Stepper icon="plus" label={t("Une séance de plus")} onPress={() => changeTarget(1)} />
              </View>
            ) : null}
            {isGoal ? (
              <View className="flex-row items-center gap-2" accessibilityRole="radiogroup">
                <Text className="flex-1 text-subhead text-text">{t("Durée")}</Text>
                {GOAL_WEEK_CHOICES.map((n) => {
                  const on = weeksChoice === n;
                  const locked = n !== GOAL_PROGRAM_WEEKS && !premium;
                  return (
                    <TouchableOpacity
                      key={n}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={locked ? t("{n} semaines, avec Premium", { n }) : t("{n} semaines", { n })}
                      onPress={() => chooseWeeks(n)}
                      className={`min-h-11 flex-row items-center gap-1 rounded-full px-4 ${on ? "bg-primary" : "bg-highlight"}`}
                    >
                      {locked ? <MaterialCommunityIcons name="lock-outline" size={16} color={colors.textMuted} /> : null}
                      <Text className={`text-footnote font-semibold ${on ? "text-on-primary" : "text-text"}`}>{t("{n} sem.", { n })}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : null}
          </View>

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

          {weeksView.map((w, i) => (
            <FadeInView key={w.weekStart.getTime()} delay={Math.min(60 + i * 20, 200)}>
              <WeekBlock week={w} detailed={premium} onLocked={() => lock("coach_program")} />
            </FadeInView>
          ))}

          {!canPlan ? (
            <ReadOnlyNote text={t("Seuls le propriétaire et l'équipe autorisée peuvent planifier les séances de ce cheval.")} />
          ) : isGoal ? (
            <View className="gap-3">
              <PrimaryButton
                label={added ? t("Bloc commencé") : premium ? t("Commencer et tout ajouter au planning ({n} séances)", { n: allSessions.length }) : t("Commencer ce programme")}
                onPress={() => start(premium)}
                disabled={added}
                testID="program-start"
              />
              {!premium && !added ? (
                <TouchableOpacity accessibilityRole="button" onPress={() => start(true)} className="min-h-11 flex-row items-center justify-center gap-2">
                  <MaterialCommunityIcons name="lock-outline" size={16} color={colors.primary} />
                  <Text className="text-subhead font-semibold text-link">{t("Tout ajouter au planning, avec les exercices : Premium")}</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : allSessions.length > 0 ? (
            <PrimaryButton
              label={added ? t("Ajouté au planning") : premium ? t("Tout ajouter au planning ({n} séances)", { n: allSessions.length }) : t("Tout ajouter au planning avec Premium")}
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

function Stepper({ icon, label, onPress }: { icon: "minus" | "plus"; label: string; onPress: () => void }) {
  const colors = useThemeColors();
  return (
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={6} className="h-11 w-11 items-center justify-center rounded-full bg-highlight">
      <MaterialCommunityIcons name={icon} size={20} color={colors.primary} />
    </TouchableOpacity>
  );
}

/**
 * Un bloc commencé : sa photo, où on en est, la suite adaptée (Premium),
 * l'arrêter ; fini, son bilan et le prochain bloc.
 */
function BlockScreen({
  block,
  horse,
  ctx,
  availability,
  premium,
  canPlan,
  now,
  addToPlanning,
  lock,
}: {
  block: ProgramBlock;
  horse: { id: string; name: string; sharedRole?: unknown };
  ctx: NonNullable<ReturnType<typeof useCoachContext>>;
  availability: { weekdays: number[]; minutes: number; target: number };
  premium: boolean;
  canPlan: boolean;
  now: Date;
  addToPlanning: (list: SessionView[], title: string) => number;
  lock: (feature: string) => void;
}) {
  const colors = useThemeColors();
  const toast = useToast();
  const kind = block.kind === "fitness" ? "fitness" : "focus";
  const title = goalTitle(kind, block.focus, horse.name);
  const state = blockState(block, ctx, now);
  const progress = blockProgress(block, ctx.sessions, now);
  const weeks = blockWeeksView(block);
  const summary = blockSummary(block, ctx.sessions);
  const next = useNextBlock(state === "finished" ? (horse as never) : null, now);

  // Bilan ouvert : noté une fois (fin du bloc, carte de l'Accueil).
  useEffect(() => {
    if (state !== "finished" || block.summarySeenAt) return;
    recordProgramBlock({ ...block, summarySeenAt: isoDate(now) });
    track("program_block_finished", { kind, done: summary.done, planned: summary.planned, active_weeks: summary.activeWeeks, weeks: summary.totalWeeks, premium });
    // Une fois, à la première ouverture du bilan.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  function adapt() {
    if (!premium) return lock("coach_program_adapt");
    const r = adaptBlock(block, ctx, availability, now);
    if (r.status === "paused") return toast.show(r.reason);
    if (r.status === "unchanged") return toast.show(t("La dernière semaine a commencé : rien à refaire."));
    recordProgramBlock(r.block);
    hapticSuccess();
    track("program_block_adapted", { kind, held: r.held });
    toast.show(r.held ? t("Suite refaite : la semaine prochaine reprend la même phase, en douceur.") : t("Suite refaite d'après tes séances."));
  }

  function addRest() {
    if (!premium) return lock("coach_program");
    const n = addToPlanning(weeks.flatMap((w) => w.sessions), title);
    hapticSuccess();
    track("coach_program_planned", { kind, count: n, from: "block" });
    toast.show(n === 0 ? t("Tout est déjà au planning.") : n === 1 ? t("1 séance planifiée") : t("{n} séances planifiées", { n }));
  }

  function stop() {
    Alert.alert(t("Arrêter ce bloc ?"), t("Ses séances déjà au planning restent. Tu pourras en commencer un autre."), [
      { text: t("Annuler"), style: "cancel" },
      {
        text: t("Arrêter"),
        style: "destructive",
        onPress: () => {
          hapticTap();
          recordProgramBlock({ ...block, status: "abandoned" });
          track("program_block_stopped", { kind, week: progress.week, weeks: progress.totalWeeks });
          router.back();
        },
      },
    ]);
  }

  return (
    <Screen edges={["top", "bottom"]} header={<ModalHeader title={title} titleAccent={kind === "fitness" ? horse.name : null} onClose={() => router.back()} />}>
      <View className={CARD}>
        <Text className="text-footnote font-bold uppercase tracking-wide text-muted">
          {state === "finished" ? t("Bloc terminé") : t("Semaine {week} sur {total}", { week: progress.week, total: progress.totalWeeks })}
        </Text>
        <Text className="font-display text-title3 text-text">{t("Séances faites : {done} / {planned}", { done: progress.done, planned: progress.planned })}</Text>
        {state === "paused" ? (
          <View className="flex-row items-start gap-2">
            <MaterialCommunityIcons name="medical-bag" size={20} color={colors.accent} />
            <Text className="flex-1 text-subhead text-text">{t("En pause : blessé, en soins ou au repos, c'est le vétérinaire qui décide de la reprise.")}</Text>
          </View>
        ) : null}
        {state === "active" && canPlan ? (
          <View className="gap-2">
            <LockableAction icon="refresh" label={t("Adapter la suite à ce qui a été fait")} locked={!premium} onPress={adapt} />
            <LockableAction icon="calendar-plus" label={t("Ajouter les séances à venir au planning")} locked={!premium} onPress={addRest} />
          </View>
        ) : null}
      </View>

      {state === "finished" ? (
        <View className={CARD}>
          <Text className="text-footnote font-bold uppercase tracking-wide text-muted" accessibilityRole="header">
            {t("Le bilan")}
          </Text>
          <Text className="text-subhead text-text">{t("Semaines actives : {n} / {total}", { n: summary.activeWeeks, total: summary.totalWeeks })}</Text>
          {premium ? (
            <>
              <Text className="text-subhead text-text">{t("Temps en selle et à pied : {minutes} min", { minutes: summary.minutes })}</Text>
              {next ? (
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => {
                    hapticTap();
                    track("coach_program_chosen", { choice: `next_${next.kind}`, from: "summary" });
                    router.replace({ pathname: "/program", params: { kind: next.kind, horse: horse.id, ...(next.kind === "focus" ? { focus: next.focus } : {}) } });
                  }}
                  className="gap-1 rounded-field bg-highlight p-4"
                >
                  <Text className="text-subhead font-semibold text-text">
                    {next.kind === "fitness" ? t("Prochain bloc : remise en forme") : t("Prochain bloc : progresser sur {focus}", { focus: FOCUS_LABEL(next.focus) })}
                  </Text>
                  <Text className="text-footnote text-muted">{next.reason}</Text>
                </TouchableOpacity>
              ) : null}
            </>
          ) : (
            <LockableAction icon="chart-timeline-variant" label={t("Le bilan détaillé et ton prochain bloc personnalisé")} locked onPress={() => lock("coach_program_summary")} />
          )}
        </View>
      ) : null}

      {weeks.map((w, i) => (
        <FadeInView key={w.weekStart.getTime()} delay={Math.min(60 + i * 20, 200)}>
          <WeekBlock week={w} detailed={premium} onLocked={() => lock("coach_program")} current={state === "active" && i === progress.week - 1} />
        </FadeInView>
      ))}

      {state !== "finished" && canPlan ? (
        <TouchableOpacity accessibilityRole="button" onPress={stop} className="min-h-11 items-center justify-center">
          <Text className="text-subhead font-semibold text-danger">{t("Arrêter ce bloc")}</Text>
        </TouchableOpacity>
      ) : null}
      <Text className="text-footnote text-muted">{t("Un repère préparé par l'app : ton enseignant et ton vétérinaire ont le dernier mot.")}</Text>
    </Screen>
  );
}

function LockableAction({ icon, label, locked, onPress }: { icon: "refresh" | "calendar-plus" | "chart-timeline-variant"; label: string; locked: boolean; onPress: () => void }) {
  const colors = useThemeColors();
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={locked ? t("{label}, avec Premium", { label }) : label}
      onPress={onPress}
      className="min-h-11 flex-row items-center gap-2"
    >
      <MaterialCommunityIcons name={locked ? "lock-outline" : icon} size={20} color={colors.primary} />
      <Text className="flex-1 text-subhead font-semibold text-link">{label}</Text>
    </TouchableOpacity>
  );
}

function WeekBlock({ week, detailed, onLocked, current = false }: { week: WeekView; detailed: boolean; onLocked: () => void; current?: boolean }) {
  const colors = useThemeColors();
  const [open, setOpen] = useState<number | null>(null);
  return (
    <View className={CARD} style={current ? { borderColor: colors.primary } : undefined}>
      <View className="gap-1">
        <Text className="text-footnote font-bold uppercase tracking-wide text-muted">
          {current ? t("Cette semaine") : t("Semaine du {date}", { date: week.weekStart.toLocaleDateString(LOCALE, { day: "numeric", month: "short" }) })}
        </Text>
        <Text className="font-display text-title3 text-text">{week.phase.title}</Text>
        <Text className="text-subhead text-muted">{week.phase.goal}</Text>
      </View>
      {week.alreadyPlanned > 0 ? (
        <Text className="text-subhead text-muted">
          {week.alreadyPlanned === 1 ? t("1 séance déjà au planning cette semaine.") : t("{n} séances déjà au planning cette semaine.", { n: week.alreadyPlanned })}
        </Text>
      ) : week.sessions.length === 0 && week.competitionDays.length === 0 ? (
        <Text className="text-subhead text-muted">{t("Pas de séance à préparer cette semaine.")}</Text>
      ) : null}
      {week.competitionDays.map((d) => (
        <View key={d.getTime()} className="flex-row items-center gap-3">
          <MaterialCommunityIcons name="trophy-outline" size={20} color={colors.accent} />
          <Text className="flex-1 text-subhead font-semibold text-text">
            {dayName(d)} · {t("Concours")}
          </Text>
        </View>
      ))}
      {week.sessions.map((s) => {
        const isOpen = open === s.date.getTime();
        const exercises = s.exerciseIds.map((id) => exerciseById(id)).filter((e): e is NonNullable<typeof e> => !!e);
        return (
          <View key={s.date.getTime()} className="gap-2">
            <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded: isOpen }} onPress={() => setOpen(isOpen ? null : s.date.getTime())} className="flex-row items-center gap-3">
              <MaterialCommunityIcons name={s.type === "TRAVAIL_A_PIED" ? "shoe-print" : "horse-variant"} size={20} color={colors.primary} />
              <Text className="flex-1 text-subhead text-text">
                {dayName(s.date)} · {SESSION_META[s.type].title}
              </Text>
              <Text className="text-footnote text-muted">
                {s.durationMin} min · {INTENSITY[s.intensity]}
              </Text>
            </TouchableOpacity>
            {isOpen ? (
              detailed ? (
                <View className="gap-1 pl-8">
                  {exercises.map((e) => (
                    <Text key={e.id} className="text-footnote text-text">
                      • {e.title.replace(/\*\*/g, "")}
                    </Text>
                  ))}
                  {exercises.length ? (
                    <TouchableOpacity
                      accessibilityRole="button"
                      onPress={() => {
                        hapticTap();
                        track("guided_session_from_program", { type: s.type });
                        router.push({ pathname: "/guided-session", params: { ids: s.exerciseIds.join(",") } });
                      }}
                      className="min-h-11 flex-row items-center gap-2"
                    >
                      <MaterialCommunityIcons name="play-circle-outline" size={20} color={colors.primary} />
                      <Text className="text-subhead font-semibold text-link">{t("Suivre pas à pas")}</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              ) : (
                <TouchableOpacity accessibilityRole="button" onPress={onLocked} className="min-h-11 flex-row items-center gap-2 pl-8">
                  <MaterialCommunityIcons name="lock-outline" size={16} color={colors.textMuted} />
                  <Text className="flex-1 text-footnote text-muted">{t("Les exercices de chaque séance et « Suivre pas à pas » sont dans Premium.")}</Text>
                </TouchableOpacity>
              )
            ) : null}
          </View>
        );
      })}
    </View>
  );
}
