import { useMemo, useState } from "react";
import { ScrollView, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import { Text } from "@/components/AppText";
import { PrimaryButton } from "@/components/onboarding";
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
import { saveWorkPause, useCheckIns, useWorkPauses } from "@/today/checkInStore";
import { todayCheckIn } from "@/today/checkIn";
import { ginMessages } from "@/coach/ginMessages";
import { pauseStatus } from "@/coach/workPause";
import { formatDate } from "@/lib/dateFormat";
import { useAgenda } from "@/agenda/store";
import { isoDate } from "@/coach/facts";
import { useNextBlock } from "@/coach/useNextBlock";
import { useHorsePremium } from "@/subscription/useHorsePremium";
import { openPaywall } from "@/subscription/paywall";
import { useProgramBlocks } from "@/coach/programHistoryStore";
import { activeBlock, finishedUnseenBlock } from "@/coach/programHistory";
import { blockProgress } from "@/coach/programBlock";
import { useCoachContext } from "@/coach/useCoachContext";
import { FOCUS_LABEL, goalTitle } from "@/coach/programFocus";
import { LOCALE, t } from "@/i18n";
import { CoachWeek } from "../plan-week";
import { ProgramHeroCard, ProgramInviteCard } from "@/coach/components/ProgramHeroCard";
import { useRecommendedProgram } from "@/coach/useRecommendedProgram";
import type { PlannedFromCoach } from "@/coach/components/WeekPlanCard";
import { figureShowcase } from "@/coach/showcase";
import { libraryExercises } from "@/coach/exerciseLibrary";
import { WEEK_COACH_ENABLED } from "@/lib/features";
import { hapticSuccess, hapticTap } from "@/lib/haptics";
import { track } from "@/lib/analytics";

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
  const { horses, selectedHorse, updateHorse } = useHorses();
  const pauses = useWorkPauses();
  const { appointments } = useAgenda();
  const checkIns = useCheckIns();
  const { addSession } = useSessions();
  const rights = useHorseRights();
  const horse = selectedHorse ?? horses[0] ?? null;
  const [now] = useState(() => new Date());
  const next = useNextBlock(horse, now);
  // LE programme conseillé (le même que la liste et l'Accueil).
  const recommendation = useRecommendedProgram(horse, now);
  const horsePremium = useHorsePremium(horse);
  const coachCtx = useCoachContext(horse);
  const horseSessions = coachCtx?.sessions ?? [];
  const programBlocks = useProgramBlocks();
  const runningBlock = horse ? activeBlock(programBlocks, horse.id, now) : null;
  const runningProgress = runningBlock ? blockProgress(runningBlock, horseSessions, now) : null;
  // Bloc fini dont le bilan n'a pas encore été ouvert.
  const finishedBlock = horse ? finishedUnseenBlock(programBlocks, horse.id, now) : null;
  const canPlan = !!horse && (rights.can(horse.id, "manage_sessions") || rights.can(horse.id, "own_sessions"));
  const canEdit = !!horse && rights.can(horse.id, "edit_details") && !horse.sharedRole;
  const record = horse ? (pauses[horse.id] ?? null) : null;
  const status = horse ? pauseStatus(horse, record, now) : "working";
  // Pas de programme en cours, cheval au travail, pas de bilan qui attend : l'invitation.
  const invite = !runningBlock && !finishedBlock && status === "working";
  // Programme en cours et cheval au travail : sa semaine passe devant.
  const blockFirst: boolean = !!runningBlock && status === "working" && WEEK_COACH_ENABLED;
  // Concours à venir de ce cheval : chacun a sa préparation complète.
  const competitions = useMemo(() => {
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return horse
      ? appointments.filter((a) => a.type === "concours" && a.horseId === horse.id && a.date >= today).sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, 3)
      : [];
  }, [appointments, horse, now]);
  // Gin écrit le premier : ce que le carnet lui apprend aujourd'hui.
  const messages = useMemo(
    () => (horse ? ginMessages({ horseId: horse.id, horseName: horse.name, now, appointments, checkIn: todayCheckIn(checkIns, horse.id, now) }) : []),
    [horse, now, appointments, checkIns]
  );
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

      {messages.length > 0 ? (
        <View className="gap-2">
          {messages.map((m, i) => (
            <FadeInView key={m.id + i} delay={Math.min(30 + i * 60, 200)}>
              <View className="gap-2 self-start rounded-card rounded-tl-md bg-highlight px-4 py-3" style={{ maxWidth: "92%" }}>
                <Text className="text-subhead leading-5 text-text">{m.text}</Text>
                {m.action ? (
                  <TouchableOpacity
                    accessibilityRole="button"
                    hitSlop={6}
                    onPress={() => open(`gin_${m.id}`, () => router.push(m.action!.href as never))}
                    className="self-start rounded-full border border-border bg-surface px-3 py-1"
                  >
                    <Text className="text-footnote font-semibold text-link">{m.action.label}</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </FadeInView>
          ))}
        </View>
      ) : null}

      {horses.length > 1 ? (
        <FadeInView delay={30}>
          <HorseSwitcher />
        </FadeInView>
      ) : null}

      {/* Programme en cours : « Ton programme » en tête, rien au-dessus
          (décision du 2026-12-13 : où il en est, la prochaine séance, un bouton). */}
      {blockFirst && horse && runningBlock ? (
        <FadeInView delay={40}>
          <ProgramHeroCard block={runningBlock} horse={horse} from="coach" />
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

      {/* Un programme en cours : SA semaine en premier, avec son gros bouton
          (décision du 2026-12-12) ; sinon les programmes d'abord. */}
      {blockFirst ? (
        <>
      {!horse ? (
        <FadeInView delay={70}>
          <View className={`${CARD} items-center`}>
            <Text className="text-center text-subhead text-text">{t("Gin a besoin de connaître ton cheval pour préparer sa semaine.")}</Text>
            <EmptyStateButton label={t("Ajouter mon cheval")} onPress={() => router.push("/add-horse-modal")} />
          </View>
        </FadeInView>
      ) : WEEK_COACH_ENABLED ? (
        // La semaine du programme est dans « Ton programme », en tête : pas un autre plan ici.
        <View className="gap-3">
          {canEdit ? (
            <PauseCard
              name={horse.name}
              status={status}
              since={record?.since ?? null}
              repriseUntil={record?.repriseUntil ?? null}
              onStop={() => open("pause", () => router.push({ pathname: "/work-pause", params: { horse: horse.id } }))}
              onFit={() => {
                hapticSuccess();
                track("work_pause_resumed", { step: "fit" });
                updateHorse(horse.id, { ...horse, fitnessLevel: "GOOD" });
                saveWorkPause(horse.id, null);
              }}
            />
          ) : null}
        </View>
      ) : null}

      {/* Ses programmes d'abord (décision du 2026-12-11) : c'est la fonction
          mise en avant, elle ne doit pas attendre sous toute la semaine. */}
      {horse && WEEK_COACH_ENABLED && status !== "stopped" ? (
        <FadeInView delay={80}>
          <View className="gap-3">
            <Text className="text-footnote font-bold uppercase tracking-wide text-muted" accessibilityRole="header">
              {t("Ses programmes")}
            </Text>
            <Text className="-mt-2 text-footnote text-muted">{t("Un plan de plusieurs semaines vers un but : remise en forme, progresser, concours.")}</Text>
            {runningBlock && blockFirst ? null : runningBlock ? (
              <ProgramRow
                icon="progress-check"
                title={t("Programme en cours : {title}", { title: goalTitle(runningBlock.kind === "fitness" ? "fitness" : "focus", runningBlock.focus, horse.name) })}
                detail={t("Semaine {week} sur {total} · séances faites : {done} / {planned}", {
                  week: runningProgress!.week,
                  total: runningProgress!.totalWeeks,
                  done: runningProgress!.done,
                  planned: runningProgress!.planned,
                })}
                onPress={() => open("program_block", () => router.push({ pathname: "/program", params: { block: runningBlock.id } }))}
              />
            ) : finishedBlock ? (
              <ProgramRow
                icon="flag-checkered"
                title={t("Programme terminé : voir le bilan")}
                detail={goalTitle(finishedBlock.kind === "fitness" ? "fitness" : "focus", finishedBlock.focus, horse.name)}
                onPress={() => open("program_summary", () => router.push({ pathname: "/program", params: { block: finishedBlock.id } }))}
              />
            ) : next && status === "working" && (horsePremium || next.number > 1) ? (
              horsePremium ? (
                <ProgramRow
                  icon="calendar-star"
                  title={next.kind === "fitness" ? t("Prochain programme : remise en forme") : t("Prochain programme : progresser sur {focus}", { focus: FOCUS_LABEL(next.focus) })}
                  detail={next.reason}
                  onPress={() =>
                    open("program_next_block", () =>
                      router.push({ pathname: "/program", params: { kind: next.kind, horse: horse.id, ...(next.kind === "focus" ? { focus: next.focus } : {}) } })
                    )
                  }
                />
              ) : (
                <ProgramRow
                  icon="lock-outline"
                  title={t("Ton prochain programme personnalisé")}
                  detail={t("Choisi d'après tes séances : l'axe le moins travaillé, jamais deux fois le même. Avec Premium.")}
                  onPress={() => open("program_next_block_locked", () => openPaywall("coach", { feature: "coach_program_next", horseId: horse.id }))}
                />
              )
            ) : null}
            {runningBlock ? (
              <ProgramRow
                icon="calendar-star"
                title={t("Choisir un programme")}
                detail={t("Remise en forme, progresser (plat, obstacles, extérieur, à pied), concours.")}
                onPress={() => open("program_picker", () => router.push({ pathname: "/programs", params: { horse: horse.id } }))}
              />
            ) : (
              // Pas de programme en cours : c'est L'action de l'onglet (décision du 2026-12-12).
              <PrimaryButton
                testID="coach-tab-choose-program"
                label={t("Choisir un programme pour {name}", { name: horse.name })}
                onPress={() => open("program_picker", () => router.push({ pathname: "/programs", params: { horse: horse.id } }))}
              />
            )}
            {status === "reprise" && record?.repriseUntil ? (
              <ProgramRow
                icon="sprout-outline"
                title={t("Programme de reprise")}
                detail={t("Semaine par semaine, avec une séance à pied pour la confiance.")}
                onPress={() =>
                  open("program_reprise", () =>
                    router.push({
                      pathname: "/program",
                      params: { kind: "reprise", horse: horse.id, ...repriseWeeksParams(record.repriseFrom ?? null, record.repriseUntil!, now) },
                    })
                  )
                }
              />
            ) : null}
            {competitions.map((c) => (
              <ProgramRow
                key={c.id}
                icon="trophy-outline"
                title={t("Préparer le concours du {date}", { date: c.date.toLocaleDateString(LOCALE, { day: "numeric", month: "long" }) })}
                detail={c.title || t("Toutes les séances jusqu'au jour J, et la check-list.")}
                onPress={() => open("program_competition", () => router.push({ pathname: "/program", params: { kind: "competition", date: isoDate(c.date), horse: horse.id } }))}
              />
            ))}
          </View>
        </FadeInView>
      ) : null}

        </>
      ) : (
        <>
      {/* Ses programmes d'abord (décision du 2026-12-11) : c'est la fonction
          mise en avant, elle ne doit pas attendre sous toute la semaine. */}
      {horse && WEEK_COACH_ENABLED && status !== "stopped" ? (
        <FadeInView delay={80}>
          <View className="gap-3">
            <Text className="text-footnote font-bold uppercase tracking-wide text-muted" accessibilityRole="header">
              {t("Ses programmes")}
            </Text>
            <Text className="-mt-2 text-footnote text-muted">{t("Un plan de plusieurs semaines vers un but : remise en forme, progresser, concours.")}</Text>
            {runningBlock && blockFirst ? null : runningBlock ? (
              <ProgramRow
                icon="progress-check"
                title={t("Programme en cours : {title}", { title: goalTitle(runningBlock.kind === "fitness" ? "fitness" : "focus", runningBlock.focus, horse.name) })}
                detail={t("Semaine {week} sur {total} · séances faites : {done} / {planned}", {
                  week: runningProgress!.week,
                  total: runningProgress!.totalWeeks,
                  done: runningProgress!.done,
                  planned: runningProgress!.planned,
                })}
                onPress={() => open("program_block", () => router.push({ pathname: "/program", params: { block: runningBlock.id } }))}
              />
            ) : finishedBlock ? (
              <ProgramRow
                icon="flag-checkered"
                title={t("Programme terminé : voir le bilan")}
                detail={goalTitle(finishedBlock.kind === "fitness" ? "fitness" : "focus", finishedBlock.focus, horse.name)}
                onPress={() => open("program_summary", () => router.push({ pathname: "/program", params: { block: finishedBlock.id } }))}
              />
            ) : invite && recommendation ? (
              // Pas de programme en cours : LE programme conseillé, en grand
              // (décision du 2026-12-13 : le même conseil partout, un bouton).
              <ProgramInviteCard
                horse={horse}
                recommendation={recommendation}
                onOpen={() =>
                  open("program_recommended", () =>
                    recommendation.program.kind === "competition"
                      ? router.push({ pathname: "/programs", params: { horse: horse.id } })
                      : router.push({ pathname: "/program", params: { kind: recommendation.program.kind, horse: horse.id, ...(recommendation.program.kind === "focus" ? { focus: recommendation.program.focus } : {}) } })
                  )
                }
                onChoose={() => open("program_picker", () => router.push({ pathname: "/programs", params: { horse: horse.id } }))}
              />
            ) : null}
            {!horsePremium && next && next.number > 1 && status === "working" && !runningBlock && !finishedBlock ? (
              <ProgramRow
                icon="lock-outline"
                title={t("Ton prochain programme personnalisé")}
                detail={t("Choisi d'après tes séances : l'axe le moins travaillé, jamais deux fois le même. Avec Premium.")}
                onPress={() => open("program_next_block_locked", () => openPaywall("coach", { feature: "coach_program_next", horseId: horse.id }))}
              />
            ) : null}
            {runningBlock ? (
              <ProgramRow
                icon="calendar-star"
                title={t("Choisir un programme")}
                detail={t("Remise en forme, progresser (plat, obstacles, extérieur, à pied), concours.")}
                onPress={() => open("program_picker", () => router.push({ pathname: "/programs", params: { horse: horse.id } }))}
              />
            ) : invite && recommendation ? null : (
              <PrimaryButton
                testID="coach-tab-choose-program"
                label={t("Choisir un programme pour {name}", { name: horse.name })}
                onPress={() => open("program_picker", () => router.push({ pathname: "/programs", params: { horse: horse.id } }))}
              />
            )}
            {status === "reprise" && record?.repriseUntil ? (
              <ProgramRow
                icon="sprout-outline"
                title={t("Programme de reprise")}
                detail={t("Semaine par semaine, avec une séance à pied pour la confiance.")}
                onPress={() =>
                  open("program_reprise", () =>
                    router.push({
                      pathname: "/program",
                      params: { kind: "reprise", horse: horse.id, ...repriseWeeksParams(record.repriseFrom ?? null, record.repriseUntil!, now) },
                    })
                  )
                }
              />
            ) : null}
            {competitions.map((c) => (
              <ProgramRow
                key={c.id}
                icon="trophy-outline"
                title={t("Préparer le concours du {date}", { date: c.date.toLocaleDateString(LOCALE, { day: "numeric", month: "long" }) })}
                detail={c.title || t("Toutes les séances jusqu'au jour J, et la check-list.")}
                onPress={() => open("program_competition", () => router.push({ pathname: "/program", params: { kind: "competition", date: isoDate(c.date), horse: horse.id } }))}
              />
            ))}
          </View>
        </FadeInView>
      ) : null}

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
          <Text className="-mt-2 text-footnote text-muted">
            {t("Les séances préparées pour cette semaine.")}
          </Text>
          <CoachWeek
            key={horse.id}
            onResumed={() => track("work_pause_resumed", { step: "reprise" })}
            horse={horse}
            now={now}
            canPlan={canPlan}
            onPlan={planCoach}
            onAddOne={() => router.navigate({ pathname: "/(tabs)/planning", params: { openForm: "session", ts: String(Date.now()) } })}
            header={false}
          />
          {canEdit ? (
            <PauseCard
              name={horse.name}
              status={status}
              since={record?.since ?? null}
              repriseUntil={record?.repriseUntil ?? null}
              onStop={() => open("pause", () => router.push({ pathname: "/work-pause", params: { horse: horse.id } }))}
              onFit={() => {
                hapticSuccess();
                track("work_pause_resumed", { step: "fit" });
                updateHorse(horse.id, { ...horse, fitnessLevel: "GOOD" });
                saveWorkPause(horse.id, null);
              }}
            />
          ) : null}
        </View>
      ) : null}

        </>
      )}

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
      <Text className="text-center text-footnote text-muted">
        {t("Repères tirés de l'IFCE, des Galops FFE et du RESPE. Horsetrack est indépendant : ni la FFE ni l'IFCE ne l'éditent.")}
      </Text>
    </Screen>
  );
}

const WEEK_MS = 7 * 86_400_000;

/** Semaines de la reprise et semaines déjà passées : le programme reprend à
 * la bonne phase au lieu de recommencer au pas. */
function repriseWeeksParams(fromIso: string | null, untilIso: string, now: Date): { weeks: string; elapsed: string } {
  const until = new Date(untilIso).getTime();
  if (!fromIso) return { weeks: String(Math.max(1, Math.ceil((until - now.getTime()) / WEEK_MS))), elapsed: "0" };
  const from = new Date(fromIso).getTime();
  return { weeks: String(Math.max(1, Math.round((until - from) / WEEK_MS))), elapsed: String(Math.max(0, Math.floor((now.getTime() - from) / WEEK_MS))) };
}

function ProgramRow({ icon, title, detail, onPress }: { icon: "trophy-outline" | "sprout-outline" | "calendar-star" | "progress-check" | "flag-checkered" | "lock-outline"; title: string; detail: string; onPress: () => void }) {
  const colors = useThemeColors();
  return (
    <TouchableOpacity accessibilityRole="button" onPress={onPress} activeOpacity={0.85} className="flex-row items-center gap-3 rounded-card border border-border bg-surface px-4 py-3 shadow-card">
      <MaterialCommunityIcons name={icon} size={24} color={colors.accent} />
      <View className="flex-1">
        <Text className="text-subhead font-semibold text-text">{title}</Text>
        <Text className="text-footnote text-muted" numberOfLines={2}>
          {detail}
        </Text>
      </View>
      <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textMuted} />
    </TouchableOpacity>
  );
}

/** L'arrêt du cheval vu de l'onglet Coach : le déclarer, suivre la reprise
 * en douceur, puis le dire en forme (coach/workPause.ts). À l'arrêt, la
 * carte de la semaine dit déjà pourquoi et porte « Il reprend le travail ». */
function PauseCard({
  name,
  status,
  since,
  repriseUntil,
  onStop,
  onFit,
}: {
  name: string;
  status: ReturnType<typeof pauseStatus>;
  since: string | null;
  repriseUntil: string | null;
  onStop: () => void;
  onFit: () => void;
}) {
  const colors = useThemeColors();
  if (status === "working") {
    return (
      <TouchableOpacity
        testID="coach-tab-pause"
        accessibilityRole="button"
        onPress={onStop}
        className="flex-row items-center gap-3 rounded-card border border-border bg-surface px-4 py-3"
      >
        <MaterialCommunityIcons name="pause-circle-outline" size={24} color={colors.accent} />
        <View className="flex-1">
          <Text className="text-subhead font-semibold text-text">{t("{name} s'arrête ?", { name })}</Text>
          <Text className="text-footnote text-muted">{t("Blessure, repos, vacances : Gin adapte son plan.")}</Text>
        </View>
        <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textMuted} />
      </TouchableOpacity>
    );
  }
  if (status === "stopped") {
    return since ? (
      <View className="flex-row items-center gap-3 px-1">
        <MaterialCommunityIcons name="pause-circle" size={20} color={colors.accent} />
        <Text className="flex-1 text-subhead text-muted">{t("À l'arrêt depuis le {date}", { date: formatDate(new Date(since)) })}</Text>
      </View>
    ) : (
      <TouchableOpacity accessibilityRole="button" onPress={onStop} className="min-h-11 flex-row items-center gap-2 px-1">
        <MaterialCommunityIcons name="pause-circle" size={20} color={colors.accent} />
        <Text className="flex-1 text-subhead font-semibold text-link">{t("Dis à Gin depuis quand et pour combien de temps")}</Text>
      </TouchableOpacity>
    );
  }
  return (
    <View className="gap-3 rounded-card border border-border bg-surface p-4">
      <View className="flex-row items-center gap-3">
        <MaterialCommunityIcons name="sprout-outline" size={24} color={colors.success} />
        <Text className="flex-1 text-subhead text-text">
          {status === "reprise"
            ? t("Reprise en douceur jusqu'au {date} : séances courtes, sans saut ni côte.", { date: formatDate(new Date(repriseUntil!)) })
            : t("{name} a fini sa reprise. Il est en forme ?", { name })}
        </Text>
      </View>
      {status === "reprise_done" ? <EmptyStateButton label={t("Oui, en forme")} onPress={onFit} /> : null}
    </View>
  );
}

export default lazyTab(CoachTab);
