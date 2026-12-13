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
import { ListSkeleton } from "@/components/Skeleton";
import { EmptyStateButton } from "@/components/EmptyStateButton";
import { useToast } from "@/components/Toast";
import { useThemeColors } from "@/theme/ThemeProvider";
import { useHorses } from "@/horses/store";
import { useHorseRights } from "@/horses/useHorseRights";
import { useSessions, type TrainingSession } from "@/sessions/store";
import { openPaywall } from "@/subscription/paywall";
import { useHorsePremium } from "@/subscription/useHorsePremium";
import { useFreeTier } from "@/subscription/useFreeTier";
import { canStartProgramBlock, programDetailUnlocked } from "@/subscription/freeTier";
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
import { blockPlannedFuture, blockWeeksView, programWeeksView, snapshotBlock, type SessionView, type WeekView } from "@/coach/programBlock";
import { BlockScreen, WeekBlock, WeeksList } from "@/coach/components/ProgramBlockView";
import { FOCUS_SKILLS, SKILL_LABEL, isSkill, type Skill } from "@/coach/exerciseSkills";
import { workOnForFocus } from "@/today/workOn";
import { RIDER_LEVEL_CHOICES, RIDER_LEVEL_SHORT, tailoredFor } from "@/coach/tailored";
import { feelTrend } from "@/today/sessionFeel";
import { useRiderProfile } from "@/rider/store";
import { exerciseById, SESSION_TYPE_INFO } from "@/coach/exerciseLibrary";
import { formatDate } from "@/lib/dateFormat";
import { hapticSelection, hapticSuccess } from "@/lib/haptics";
import { animateNextLayout } from "@/lib/motion";
import { SESSION_META } from "@/lib/sessionContent";
import { track } from "@/lib/analytics";
import { LOCALE, t } from "@/i18n";

const CARD = "gap-3 rounded-card border border-border bg-surface p-5 shadow-card";

const programMonday = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));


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
  const params = useLocalSearchParams<{ horse?: string; kind?: string; date?: string; weeks?: string; elapsed?: string; focus?: string; block?: string; skill?: string; why?: string }>();
  const { horses, selectedHorse } = useHorses();
  const blocks = useProgramBlocks();
  const blocksReady = useProgramBlocksReady();
  const openedBlock = params.block ? (blocks.find((b) => b.id === params.block) ?? null) : null;
  const horse = horses.find((h) => h.id === (openedBlock?.horseId ?? params.horse)) ?? selectedHorse ?? null;
  const ctx = useCoachContext(horse);
  const rights = useHorseRights();
  const { sessions, addSession, deleteSession } = useSessions();
  const premium = useHorsePremium(horse);
  const freeTier = useFreeTier();
  // Gratuit resserré (décision du 2026-12-11) : le plan se voit, commencer demande Premium.
  const canStart = canStartProgramBlock({ restricted: freeTier.restricted, horsePremium: premium, shared: !!horse?.sharedRole });
  const { availability: allAvailability } = useCoachAvailabilityState();
  const weekNeeds = useWeekNeedsState();
  const kind = params.kind === "reprise" || params.kind === "fitness" || params.kind === "focus" ? params.kind : "competition";
  const isGoal = kind === "fitness" || kind === "focus";
  const focus: ProgramFocus = PROGRAM_FOCUSES.find((f) => f === params.focus) ?? "flat";
  const [weeksChoice, setWeeksChoice] = useState<number>(GOAL_PROGRAM_WEEKS);
  // « Tu veux travailler quoi ? » (coach/exerciseSkills.ts) ; null = un peu de tout.
  // Venu de « Dis à Gin ce que tu veux travailler » : la compétence comprise par Gin.
  const [pickedSkill, setSkill] = useState<Skill | null>(() => (isSkill(params.skill) ? params.skill : null));
  const [skillTouched, setSkillTouched] = useState(() => isSkill(params.skill));
  const { riderProfile, setRiderProfile } = useRiderProfile();
  // « Ce qui a coincé ? » (today/workOn.ts) : proposé d'office tant que le
  // cavalier n'a rien choisi ici, et seulement si l'axe le travaille.
  const workOnSkill = kind === "focus" ? workOnForFocus(ctx?.workOn ?? null, focus) : null;
  const skill = skillTouched ? pickedSkill : workOnSkill;
  const competitionDate = useMemo(() => {
    const [y, m, d] = (params.date ?? "").split("-").map(Number);
    return y && m && d ? new Date(y, m - 1, d) : null;
  }, [params.date]);
  const canPlan = !!horse && (rights.can(horse.id, "manage_sessions") || rights.can(horse.id, "own_sessions"));
  const [added, setAdded] = useState(false);
  const [tuning, setTuning] = useState(false);
  const [withPlanning, setWithPlanning] = useState(true);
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
    if (kind === "focus") return buildProgram(ctx, { kind, focus, weeks: weeksChoice, availability, ...options, ...(skill ? { skill } : {}) });
    return buildProgram({ ...ctx, horse: { ...ctx.horse, fitnessLevel: "REOPENING" } }, { kind, weeks: Number(params.weeks) || 2, elapsedWeeks: Number(params.elapsed) || 0, availability });
    // Calculé à l'ouverture, puis seulement quand la longueur ou le rythme
    // changent : planifier ne doit pas tout recalculer sous les yeux.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [horseId, hasCtx, blocksReady, kind, focus, compTime, weeksChoice, target, skill, riderProfile.level, params.weeks, params.elapsed, params.block]);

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
  function addToPlanning(list: SessionView[], title: string, ignoreIds: ReadonlySet<string> = new Set()): number {
    if (!horse) return 0;
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const items = list
      .filter((s) => s.date >= today)
      .map((s) => plannedFromView(s, title))
      .filter((p) => !sessions.some((s) => !ignoreIds.has(s.id) && s.horseId === horse.id && !s.cancelledAt && s.date.toDateString() === p.date.toDateString()));
    for (const [index, p] of items.entries()) {
      addSession({ horseId: horse.id, customActivityLabel: null, time: "", ...p }, { source: "coach", batchSize: items.length, batchIndex: index });
    }
    return items.length;
  }

  /** Commencer un bloc (gratuit) ; avec les séances au planning (Premium). */
  function start(withSessions: boolean) {
    if (!horse || program?.status !== "ok" || !isGoal) return;
    if (withSessions && !premium) return lock("coach_program_block");
    if (!canStart) return lock("coach_program_start");
    const go = () => {
      if (running) recordProgramBlock({ ...running, status: "abandoned" });
      const options = blockOptionsFor(blocks, horse.id, programMonday(now));
      const block = snapshotBlock(program, { horseId: horse.id, kind, focus: kind === "focus" ? focus : undefined, ...options, ...(kind === "focus" && skill ? { skill } : {}), createdOn: new Date() });
      recordProgramBlock(block);
      const count = withSessions ? addToPlanning(allSessions, goalTitle(kind, focus, horse.name)) : 0;
      hapticSuccess();
      setAdded(true);
      track("program_block_started", { kind, focus: kind === "focus" ? focus : null, weeks: block.weeks, block: options.blockIndex + 1, with_sessions: withSessions, premium });
      toast.show(withSessions ? (count === 1 ? t("Programme commencé · 1 séance planifiée") : t("Programme commencé · {n} séances planifiées", { n: count })) : t("C'est parti : sa première séance est prête."));
      router.replace({ pathname: "/program", params: { block: block.id } });
    };
    if (running) {
      Alert.alert(t("Remplacer le programme en cours ?"), t("Un seul programme à la fois : celui en cours s'arrête, ses séances déjà au planning restent."), [
        { text: t("Annuler"), style: "cancel" },
        { text: t("Remplacer"), style: "destructive", onPress: go },
      ]);
    } else go();
  }

  /** Concours et reprise : tout ajouter au planning (Premium), comme avant. */
  function addAll() {
    if (!horse || program?.status !== "ok") return;
    if (!premium) return lock(kind === "competition" ? "coach_program" : "coach_program_block");
    const title = kind === "competition" ? t("Préparation du concours") : t("Reprise de {name}", { name: horse.name });
    const count = addToPlanning(allSessions, title);
    hapticSuccess();
    setAdded(true);
    track("coach_program_planned", { kind, count });
    toast.show(count === 1 ? t("1 séance planifiée") : t("{n} séances planifiées", { n: count }));
  }

  /** Après « Adapter la suite » : les séances que le bloc avait mises au
   * planning pour la suite (pas faites) sont remplacées par les nouvelles ;
   * jamais une séance du cavalier. Rien au planning : rien à remplacer. */
  function replacePlanned(old: ProgramBlock, cut: Date, fresh: SessionView[], title: string): number {
    if (!horse) return 0;
    const owned = blockPlannedFuture(
      old,
      sessions.filter((s) => s.horseId === horse.id && !s.cancelledAt),
      cut
    );
    if (owned.length === 0) return 0;
    for (const o of owned) deleteSession(o.id);
    return addToPlanning(fresh, title, new Set(owned.map((o) => o.id)));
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
  // Bloc demandé (notification du dimanche, onglet Coach) : squelette tant que
  // l'historique se charge, état vide s'il n'existe plus (autre appareil, arrêté).
  if (params.block && (!blocksReady || (openedBlock && (!horse || !ctx || !availability)))) {
    return (
      <Screen edges={["top", "bottom"]} header={<ModalHeader title={t("Programme")} onClose={() => router.back()} />}>
        <ListSkeleton rows={4} />
      </Screen>
    );
  }
  if (params.block && !openedBlock) {
    return (
      <Screen edges={["top", "bottom"]} header={<ModalHeader title={t("Programme")} onClose={() => router.back()} />}>
        <View className={`${CARD} items-center`}>
          <CoachMascot size={56} />
          <Text className="text-center text-subhead text-text">{t("Ce programme n'est plus sur ce téléphone. Choisis-en un pour repartir.")}</Text>
          <EmptyStateButton label={t("Choisir un programme")} onPress={() => router.replace({ pathname: "/programs", params: horse ? { horse: horse.id } : {} })} />
        </View>
      </Screen>
    );
  }
  if (openedBlock && horse && ctx && availability) {
    return <BlockScreen block={openedBlock} horse={horse} ctx={ctx} availability={availability} premium={premium} canPlan={canPlan} now={now} addToPlanning={addToPlanning} replacePlanned={replacePlanned} lock={lock} />;
  }

  const title =
    kind === "competition" && competitionDate
      ? t("Concours du {date}", { date: competitionDate.toLocaleDateString(LOCALE, { day: "numeric", month: "long" }) })
      : isGoal
        ? goalTitle(kind, focus, name)
        : t("Reprise de {name}", { name });

  // Le bouton du programme, fixé en bas : visible sans défiler (iPhone SE compris).
  const footer =
    !horse || program?.status !== "ok" || !canPlan ? null : isGoal ? (
      <View className="gap-1">
        {premium && !added ? (
          // Le planning est un choix (audit du 2026-12-13) : la carte « Ton
          // programme » suffit pour suivre ; le planning ajoute les rappels.
          <TouchableOpacity
            accessibilityRole="switch"
            accessibilityState={{ checked: withPlanning }}
            onPress={() => {
              hapticSelection();
              setWithPlanning(!withPlanning);
            }}
            className="min-h-11 flex-row items-center gap-2"
            testID="program-with-planning"
          >
            <MaterialCommunityIcons name={withPlanning ? "checkbox-marked" : "checkbox-blank-outline"} size={24} color={colors.primary} />
            <Text className="flex-1 text-subhead text-text">{t("Ajouter ses {n} séances à mon planning, avec les rappels", { n: allSessions.length })}</Text>
          </TouchableOpacity>
        ) : null}
        <PrimaryButton
          label={added ? t("Programme commencé") : canStart ? t("Commencer ce programme") : t("Commencer avec Premium")}
          onPress={() => start(premium && withPlanning)}
          disabled={added}
          testID="program-start"
        />
      </View>
    ) : allSessions.length > 0 ? (
      <PrimaryButton
        label={added ? t("Ajouté au planning") : premium ? t("Tout ajouter au planning ({n} séances)", { n: allSessions.length }) : t("Tout ajouter au planning avec Premium")}
        onPress={addAll}
        disabled={added}
        testID="program-add-all"
      />
    ) : null;

  return (
    <Screen edges={["top", "bottom"]} footer={footer} header={<ModalHeader title={title} titleAccent={kind === "competition" || kind === "focus" ? null : name} onClose={() => router.back()} />}>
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
            <View className={CARD}>
              <View className="flex-row items-center gap-3">
                <CoachMascot size={56} talkKey={kind} />
                <Text className="flex-1 text-subhead leading-5 text-text">
                  {kind === "focus" && params.why
                  ? params.why.slice(0, 240)
                  : kind === "competition"
                  ? t("{n} semaines pour arriver prêts au concours. Chaque séance est préparée, tu ajustes quand tu veux.", { n: program.weeks.length - 1 })
                  : kind === "fitness"
                    ? t("{n} semaines pour remettre {name} en forme, sans échéance : de plus en plus de durée et de variété, puis une semaine de souffle.", { n: program.weeks.length, name })
                    : kind === "focus"
                      ? t("{n} semaines pour progresser sur {focus} avec {name}. Chaque séance est préparée, tu ajustes quand tu veux.", { n: program.weeks.length, focus: FOCUS_LABEL(focus), name })
                      : t("{n} semaines pour reprendre en douceur, avec une séance à pied chaque semaine pour retrouver la confiance.", { n: program.weeks.length })}
                </Text>
              </View>
              {/* Le programme en trois chiffres, comme une fiche d'entraînement. */}
              <View className="flex-row rounded-field bg-highlight py-3">
                <Stat value={String(program.weeks.length)} label={t("semaines")} />
                <Stat value={String(Math.round(allSessions.length / Math.max(1, program.weeks.length)) || allSessions.length)} label={t("séances / sem.")} />
                <Stat value={String(averageMinutes(allSessions))} label={t("min / séance")} />
              </View>
              {allSessions[0] ? (
                <View className="flex-row items-center gap-2">
                  <MaterialCommunityIcons name="flag-outline" size={20} color={colors.primary} />
                  <Text className="flex-1 text-subhead text-text">
                    <Text className="text-subhead font-semibold text-text">{t("Première séance : ")}</Text>
                    {allSessions[0].date.toLocaleDateString(LOCALE, { weekday: "long", day: "numeric", month: "long" })} · {SESSION_META[allSessions[0].type].title}
                  </Text>
                </View>
              ) : null}
            </View>
          </FadeInView>

          {blockIndex > 0 && isGoal ? (
            <Text className="text-footnote text-muted">
              {t("Programme n° {n} : des exercices renouvelés et des séances un peu plus longues que le précédent.", { n: blockIndex + 1 })}
            </Text>
          ) : null}

          {isGoal && !riderProfile.level ? (
            <View className={CARD}>
              <Text className="text-subhead font-semibold text-text" accessibilityRole="header">
                {t("Ton niveau ? Gin choisit les exercices en fonction.")}
              </Text>
              <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup">
                {RIDER_LEVEL_CHOICES.map((lv) => (
                  <TouchableOpacity
                    key={lv}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: false }}
                    onPress={() => {
                      hapticSelection();
                      setRiderProfile({ ...riderProfile, level: lv });
                      track("coach_program_level_given", { level: lv });
                    }}
                    className="min-h-11 justify-center rounded-full bg-highlight px-4"
                  >
                    <Text className="text-footnote font-semibold text-text">{RIDER_LEVEL_SHORT[lv]()}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ) : null}

          {isGoal && availability ? (
            <View className="flex-row items-start gap-2 px-1">
              <MaterialCommunityIcons name="account-check-outline" size={20} color={colors.primary} />
              <Text className="flex-1 text-footnote text-text">
                <Text className="text-footnote font-semibold text-text">{t("Fait pour {name} : ", { name })}</Text>
                {tailoredFor({
                  riderLevel: riderProfile.level ?? null,
                  weekdays: availability.weekdays,
                  minutes: availability.minutes,
                  ageYears: horse.birthYear ? now.getFullYear() - horse.birthYear : null,
                  grounds: availability.grounds,
                  skill: kind === "focus" ? skill : null,
                  skillFromWorkOn: kind === "focus" && !!skill && !skillTouched,
                  levelShift: blockOptionsFor(blocks, horse.id, programMonday(now)).levelShift,
                  feltHard: feelTrend(ctx?.feels, now) === "hard",
                }).join(" · ")}
              </Text>
            </View>
          ) : null}

          {/* Réglages repliés en une ligne (décision du 2026-12-13) : ce qu'on
              travaille, le rythme et la longueur ; « Modifier » les déplie. */}
          <View className={CARD}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityState={{ expanded: tuning }}
              accessibilityHint={t("Modifier les réglages du programme")}
              onPress={() => {
                hapticSelection();
                animateNextLayout();
                setTuning(!tuning);
              }}
              className="min-h-11 flex-row items-center gap-3"
            >
              <MaterialCommunityIcons name="tune-variant" size={20} color={colors.primary} />
              <Text className="flex-1 text-subhead text-text" numberOfLines={2}>
                {[
                  kind === "focus" ? (skill ? SKILL_LABEL[skill]() : t("Un peu de tout")) : null,
                  target !== null ? (target === 1 ? t("1 séance par semaine") : t("{n} séances par semaine", { n: target })) : null,
                  isGoal ? t("{n} semaines", { n: weeksChoice }) : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
              <Text className="text-subhead font-semibold text-link">{tuning ? t("Fermer") : t("Modifier")}</Text>
            </TouchableOpacity>
            {tuning ? (
              <View className="gap-4">
                {kind === "focus" && FOCUS_SKILLS[focus].length > 1 ? (
                  <View className="gap-3">
              <Text className="text-subhead font-semibold text-text" accessibilityRole="header">
                {t("Tu veux travailler quoi avec {name} ?", { name })}
              </Text>
              <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup">
                {[null, ...FOCUS_SKILLS[focus]].map((sk) => {
                  const on = skill === sk;
                  return (
                    <TouchableOpacity
                      key={sk ?? "all"}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      onPress={() => {
                        hapticSelection();
                        setSkill(sk);
                        setSkillTouched(true);
                        track("coach_program_skill_chosen", { focus, skill: sk ?? "all" });
                      }}
                      className={`min-h-11 justify-center rounded-full px-4 ${on ? "bg-primary" : "bg-highlight"}`}
                    >
                      <Text className={`text-footnote font-semibold ${on ? "text-on-primary" : "text-text"}`}>{sk ? SKILL_LABEL[sk]() : t("Un peu de tout")}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
                  </View>
                ) : null}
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

          <WeeksList
            weeks={weeksView}
            render={(w, i, showPhase) => (
              <FadeInView delay={Math.min(60 + i * 20, 200)}>
                <WeekBlock
                  week={w}
                  number={i + 1}
                  showPhase={showPhase}
                  detailed={isGoal ? programDetailUnlocked({ premium, week: i + 1 }) : premium}
                  horseId={horse.id}
                  onLocked={() => lock(kind === "competition" ? "coach_program" : "coach_program_block")}
                />
              </FadeInView>
            )}
          />

          {!canPlan ? (
            <ReadOnlyNote text={t("Seuls le propriétaire et l'équipe autorisée peuvent planifier les séances de ce cheval.")} />
          ) : isGoal && !canStart && !added ? (
            <Text className="text-footnote text-muted">{t("Le plan complet se voit librement. Le commencer et le suivre semaine après semaine fait partie de Premium.")}</Text>
          ) : isGoal && !premium && canStart && !added ? (
            <TouchableOpacity accessibilityRole="button" onPress={() => start(true)} className="min-h-11 flex-row items-center justify-center gap-2">
              <MaterialCommunityIcons name="lock-outline" size={16} color={colors.primary} />
              <Text className="text-subhead font-semibold text-link">{t("Tout ajouter au planning, avec les exercices : Premium")}</Text>
            </TouchableOpacity>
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

/** Durée moyenne d'une séance du programme, arrondie à 5 min. */
function averageMinutes(list: readonly { durationMin: number }[]): number {
  if (list.length === 0) return 0;
  return Math.round(list.reduce((n, s) => n + s.durationMin, 0) / list.length / 5) * 5;
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View className="flex-1 items-center" accessible accessibilityLabel={`${value} ${label}`}>
      <Text className="font-display text-title2 text-text">{value}</Text>
      <Text className="text-caption text-muted">{label}</Text>
    </View>
  );
}
