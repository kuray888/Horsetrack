import { useEffect, useState } from "react";
import { Alert, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import { Text } from "@/components/AppText";
import { Screen } from "@/components/Screen";
import { FadeInView } from "@/components/FadeInView";
import { ModalHeader } from "@/components/ModalHeader";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { useToast } from "@/components/Toast";
import { CoachMascot } from "@/components/CoachMascot";
import { useThemeColors } from "@/theme/ThemeProvider";
import type { useCoachContext } from "@/coach/useCoachContext";
import { isoDate } from "@/coach/facts";
import { FOCUS_LABEL, goalTitle } from "@/coach/programFocus";
import { RETEST_RESULTS, isFirstProgram, toDate, type ProgramBlock, type RetestResult } from "@/coach/programHistory";
import { recordProgramBlock, useProgramBlocks } from "@/coach/programHistoryStore";
import { adaptBlock, blockProgress, blockSessionCheck, blockSessionMarks, blockWeekToday, moveBlockSession, replaceBlockSession, type BlockEdit, retestAsked, blockState, blockWeekStrip, blockSummary, blockWeeksView, type SessionCheck, type SessionMark, type SessionView, type WeekCell, type WeekView } from "@/coach/programBlock";
import { ProgramHeroCard } from "@/coach/components/ProgramHeroCard";
import { sessionWhy } from "@/coach/sessionWhy";
import type { ProgramFocus } from "@/coach/program";
import type { Skill } from "@/coach/exerciseSkills";
import { PrimaryButton } from "@/components/onboarding";
import { programDetailUnlocked } from "@/subscription/freeTier";
import type { Horse } from "@/horses/store";
import { useNextBlock } from "@/coach/useNextBlock";
import { exerciseById } from "@/coach/exerciseLibrary";
import { SESSION_META } from "@/lib/sessionContent";
import { hapticSelection, hapticSuccess, hapticTap } from "@/lib/haptics";
import { animateNextLayout } from "@/lib/motion";
import { track } from "@/lib/analytics";
import { LOCALE, t } from "@/i18n";

const CARD = "gap-3 rounded-card border border-border bg-surface p-5 shadow-card";
const INTENSITY = { LOW: t("légère"), MEDIUM: t("modérée"), HIGH: t("soutenue") } as const;

const dayName = (d: Date) => {
  const s = d.toLocaleDateString(LOCALE, { weekday: "short", day: "numeric" });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/**
 * Un bloc commencé : sa photo, où on en est, la suite adaptée (Premium),
 * l'arrêter ; fini, son bilan et le prochain bloc.
 */
export function BlockScreen({
  block,
  horse,
  ctx,
  availability,
  premium,
  canPlan,
  now,
  addToPlanning,
  replacePlanned,
  lock,
  record = recordProgramBlock,
}: {
  block: ProgramBlock;
  horse: Horse;
  ctx: NonNullable<ReturnType<typeof useCoachContext>>;
  availability: { weekdays: number[]; minutes: number; target: number };
  premium: boolean;
  canPlan: boolean;
  now: Date;
  addToPlanning: (list: SessionView[], title: string) => number;
  /** Remplace au planning les séances à venir du bloc ; renvoie le nombre ajouté. */
  replacePlanned: (old: ProgramBlock, cut: Date, fresh: SessionView[], title: string, days?: readonly Date[]) => number;
  lock: (feature: string) => void;
  /** Enregistre le bloc modifié ; l'aperçu de dev passe une fonction qui ne garde rien. */
  record?: (block: ProgramBlock) => void;
}) {
  const toast = useToast();
  // Semaine 1 offerte : seulement pour le tout premier programme (programHistory.ts).
  const firstProgram = isFirstProgram(useProgramBlocks(), block.id);
  const kind = block.kind === "fitness" ? "fitness" : "focus";
  const title = goalTitle(kind, block.focus, horse.name);
  const state = blockState(block, ctx, now);
  const progress = blockProgress(block, ctx.sessions, now);
  const weeks = blockWeeksView(block);
  const summary = blockSummary(block, ctx.sessions);
  const next = useNextBlock(state === "finished" ? (horse as never) : null, now);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  // Bilan ouvert : noté une fois (fin du bloc, carte de l'Accueil).
  useEffect(() => {
    if (state !== "finished" || block.summarySeenAt) return;
    // Fin de bloc fêtée : une fois, à la première ouverture du bilan.
    if (summary.done > 0) hapticSuccess();
    record({ ...block, summarySeenAt: isoDate(now) });
    track("program_block_finished", { kind, done: summary.done, planned: summary.planned, active_weeks: summary.activeWeeks, weeks: summary.totalWeeks, premium });
    // Une fois, à la première ouverture du bilan.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  function adapt() {
    if (!premium) return lock("coach_program_adapt");
    const r = adaptBlock(block, ctx, availability, now);
    if (r.status === "paused") return toast.show(r.reason);
    if (r.status === "unchanged") return toast.show(t("La dernière semaine a commencé : rien à refaire."));
    record(r.block);
    const fresh = blockWeeksView(r.block).flatMap((w) => w.sessions).filter((s) => s.date >= r.cut);
    replacePlanned(block, r.cut, fresh, title);
    hapticSuccess();
    track("program_block_adapted", { kind, held: r.held });
    toast.show(r.held ? t("Suite refaite : la semaine prochaine reprend la même phase, en douceur.") : t("Suite refaite d'après tes séances."));
  }

  /** Une séance ajustée (déplacée, remplacée) : le programme enregistré, et
   * le planning suit si le programme y avait mis ses séances. */
  function edit(r: BlockEdit, days: Date[], action: "move" | "replace" | "indoor") {
    if (r.status !== "ok") {
      hapticTap();
      toast.show(r.reason);
      return;
    }
    record(r.block);
    // Seulement les jours touchés : le reste du planning ne bouge pas.
    const cut = new Date(Math.min(...days.map((d) => d.getTime())));
    cut.setHours(0, 0, 0, 0);
    replacePlanned(block, cut, blockWeeksView(r.block).flatMap((w) => w.sessions), title, days);
    hapticSuccess();
    track("program_session_adjusted", { action, kind });
    toast.show(action === "move" ? t("Séance déplacée.") : action === "indoor" ? t("Version en carrière ou au manège.") : t("Nouveaux exercices pour cette séance."));
  }

  function addRest() {
    if (!premium) return lock("coach_program_block");
    const n = addToPlanning(weeks.flatMap((w) => w.sessions), title);
    hapticSuccess();
    track("coach_program_planned", { kind, count: n, from: "block" });
    toast.show(n === 0 ? t("Tout est déjà au planning.") : n === 1 ? t("1 séance planifiée") : t("{n} séances planifiées", { n }));
  }

  function stop() {
    Alert.alert(t("Arrêter ce programme ?"), t("Ses séances déjà au planning restent. Tu pourras en commencer un autre."), [
      { text: t("Annuler"), style: "cancel" },
      {
        text: t("Arrêter"),
        style: "destructive",
        onPress: () => {
          hapticTap();
          record({ ...block, status: "abandoned" });
          track("program_block_stopped", { kind, week: progress.week, weeks: progress.totalWeeks });
          router.back();
        },
      },
    ]);
  }

  const marks = blockSessionMarks(block, ctx.sessions, now);
  const nextUp = marks.find((m) => m.mark === "upcoming") ?? null;
  const markOf = (s: SessionView): SessionMark | "next" | null => {
    if (state !== "active" && state !== "paused") return null;
    if (nextUp && nextUp.date.getTime() === s.date.getTime()) return "next";
    return marks.find((m) => m.date.getTime() === s.date.getTime())?.mark ?? null;
  };
  const started = today >= toDate(block.startedAt);
  // Le même compte que la carte : jamais plus de séances faites que prévues.
  const programDone = marks.filter((m) => m.mark === "done").length;
  // « Suivre pas à pas » : seulement les séances de la semaine qui compte aujourd'hui.
  const followWeek = blockWeekToday(block, now);

  return (
    <Screen edges={["top", "bottom"]} header={<ModalHeader title={title} titleAccent={kind === "fitness" ? horse.name : null} onClose={() => router.back()} />}>
      {state === "finished" ? (
        <FadeInView>
          <View className={`${CARD} items-center`}>
            <CoachMascot size={72} talkKey={block.id} />
            {/* Jamais de faux bravo ni de reproche : sans séance notée, on repart simplement. */}
            <Text className="text-center font-display text-title2 text-text">{programDone > 0 ? t("Programme terminé : bravo à vous deux") : t("Programme terminé")}</Text>
            <Text className="text-center text-subhead text-muted">
              {programDone === 0
                ? t("Aucune séance notée pendant ce programme : le suivant repart de là où vous en êtes.")
                : t("Séances du programme faites avec {name} : {done} sur {planned}.", { name: horse.name, done: programDone, planned: marks.length })}
            </Text>
            <WeekStrip cells={blockWeekStrip(block, ctx.sessions, now)} />
          </View>
        </FadeInView>
      ) : (
        // En cours ou en pause : la même carte que l'Accueil et l'onglet Coach.
        <FadeInView>
          <ProgramHeroCard block={block} horse={horse} from="program" showOpen={false} />
        </FadeInView>
      )}

      {retestAsked(block, now, ctx.sessions) ? (
        <RetestCard
          value={block.retestResult ?? null}
          name={horse.name}
          onChoose={(r) => {
            record({ ...block, retestResult: r, updatedAt: new Date().toISOString() });
            track("program_retest_given", { result: r, kind });
          }}
        />
      ) : null}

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
                <View className="gap-2">
                  <Text className="text-footnote text-muted">{next.reason}</Text>
                  <PrimaryButton
                    label={next.kind === "fitness" ? t("Prochain programme : remise en forme") : t("Prochain programme : progresser sur {focus}", { focus: FOCUS_LABEL(next.focus) })}
                    onPress={() => {
                      track("coach_program_chosen", { choice: `next_${next.kind}`, from: "summary" });
                      router.replace({ pathname: "/program", params: { kind: next.kind, horse: horse.id, ...(next.kind === "focus" ? { focus: next.focus } : {}) } });
                    }}
                  />
                </View>
              ) : null}
            </>
          ) : (
            <LockableAction icon="chart-timeline-variant" label={t("Le bilan détaillé et ton prochain programme personnalisé")} locked onPress={() => lock("coach_program_summary")} />
          )}
        </View>
      ) : null}

      <Text className="px-1 pt-2 text-footnote font-bold uppercase tracking-wide text-muted" accessibilityRole="header">
        {t("Toutes les séances")}
      </Text>
      <WeeksList
        weeks={weeks}
        from={state === "active" || state === "paused" ? progress.week - 1 : 0}
        render={(w, i, showPhase) => (
          <FadeInView delay={Math.min(60 + i * 20, 200)}>
            <WeekBlock
              week={w}
              number={i + 1}
              showPhase={showPhase}
              detailed={programDetailUnlocked({ premium, week: i + 1, firstProgram })}
              onLocked={() => lock("coach_program_block")}
              current={started && state === "active" && i === progress.week - 1}
              check={state === "active" ? (s) => (s.date >= today ? blockSessionCheck(s, ctx) : null) : undefined}
              mark={markOf}
              focus={block.focus}
              skill={block.skill}
              onMove={state === "active" && canPlan && programDetailUnlocked({ premium, week: i + 1, firstProgram }) ? (s, to) => edit(moveBlockSession(block, s.date, to, ctx, now), [s.date, to], "move") : undefined}
              onReplace={state === "active" && canPlan && programDetailUnlocked({ premium, week: i + 1, firstProgram }) ? (s, indoor) => edit(replaceBlockSession(block, s.date, ctx, { indoor }), [s.date], indoor ? "indoor" : "replace") : undefined}
              canFollow={(s) => state === "active" && marks.some((m) => m.date.getTime() === s.date.getTime() && m.week === followWeek)}
              horseId={horse.id}
            />
          </FadeInView>
        )}
      />

      {(state === "active" || state === "paused") && canPlan ? <ManageProgram premium={premium} canAdapt={state === "active"} onAdapt={adapt} onAddRest={addRest} onStop={stop} /> : null}
      <Text className="text-footnote text-muted">{t("Un repère préparé par l'app : ton enseignant et ton vétérinaire ont le dernier mot.")}</Text>
    </Screen>
  );
}

/** « Gérer le programme » : les actions rares, repliées sous les séances. */
function ManageProgram({ premium, canAdapt, onAdapt, onAddRest, onStop }: { premium: boolean; canAdapt: boolean; onAdapt: () => void; onAddRest: () => void; onStop: () => void }) {
  const colors = useThemeColors();
  const [open, setOpen] = useState(false);
  return (
    <View className={CARD}>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => {
          hapticSelection();
          animateNextLayout();
          setOpen(!open);
        }}
        className="min-h-11 flex-row items-center gap-3"
      >
        <MaterialCommunityIcons name="tune-variant" size={20} color={colors.primary} />
        <Text className="flex-1 text-subhead font-semibold text-text">{t("Gérer le programme")}</Text>
        <MaterialCommunityIcons name={open ? "chevron-up" : "chevron-down"} size={20} color={colors.textMuted} />
      </TouchableOpacity>
      {open ? (
        <View className="gap-1">
          {canAdapt ? <LockableAction icon="refresh" label={t("Refaire les semaines à venir d'après tes séances")} locked={!premium} onPress={onAdapt} /> : null}
          <LockableAction icon="calendar-plus" label={t("Ajouter les séances à venir au planning")} locked={!premium} onPress={onAddRest} />
          <TouchableOpacity accessibilityRole="button" onPress={onStop} className="min-h-11 flex-row items-center gap-2">
            <MaterialCommunityIcons name="stop-circle-outline" size={20} color={colors.danger} />
            <Text className="flex-1 text-subhead font-semibold text-danger">{t("Arrêter ce programme")}</Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
}

const RETEST_LABEL: Record<RetestResult, () => string> = {
  better: () => t("Mieux"),
  same: () => t("Pareil"),
  worse: () => t("Moins bien"),
};
const RETEST_ANSWER: Record<RetestResult, () => string> = {
  better: () => t("Noté : le prochain programme commencera un cran plus haut."),
  same: () => t("Noté : le prochain programme garde ce niveau."),
  worse: () => t("Noté : le prochain programme reprendra plus simple, pour consolider."),
};

/** « Par rapport à la semaine 1 ? » après la séance de reprise : un toucher,
 * qui règle la difficulté de départ du bloc suivant (nextLevelShift). */
function RetestCard({ value, name, onChoose }: { value: RetestResult | null; name: string; onChoose: (r: RetestResult) => void }) {
  const colors = useThemeColors();
  return (
    <View className={CARD}>
      <View className="flex-row items-center gap-2">
        <MaterialCommunityIcons name="chart-line" size={20} color={colors.primary} />
        <Text className="flex-1 text-subhead font-semibold text-text">{t("Même séance qu'en semaine 1 : c'était comment pour {name} ?", { name })}</Text>
      </View>
      <View className="flex-row gap-2" accessibilityRole="radiogroup">
        {RETEST_RESULTS.map((r) => {
          const on = value === r;
          return (
            <TouchableOpacity
              key={r}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              onPress={() => {
                hapticSelection();
                animateNextLayout();
                onChoose(r);
              }}
              className={`min-h-11 flex-1 items-center justify-center rounded-full border ${on ? "border-primary bg-primary" : "border-border bg-background"}`}
            >
              <Text className={`text-subhead font-semibold ${on ? "text-on-primary" : "text-text"}`}>{RETEST_LABEL[r]()}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      {value ? <Text className="text-footnote text-muted">{RETEST_ANSWER[value]()}</Text> : null}
    </View>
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

export function WeekBlock({
  week,
  detailed,
  onLocked,
  current = false,
  check,
  mark,
  canFollow,
  focus,
  skill,
  onMove,
  onReplace,
  horseId,
  number,
  showPhase = true,
}: {
  week: WeekView;
  /** Rang de la semaine dans le programme (« Semaine 2 · 21 déc. »). */
  number?: number;
  /** But de la phase : seulement quand elle change d'une semaine à l'autre. */
  showPhase?: boolean;
  /** Cheval de la séance guidée (son nom, « Comment c'était ? »). */
  horseId?: string;
  detailed: boolean;
  onLocked: () => void;
  current?: boolean;
  /** Séance d'un bloc revérifiée avec les règles de son jour (null : passée). */
  check?: (s: SessionView) => SessionCheck | null;
  /** État de la séance dans un programme commencé (faite, prochaine…). */
  mark?: (s: SessionView) => SessionMark | "next" | null;
  /** « Suivre pas à pas » permis pour cette séance (absent : toujours, fiche d'un programme). */
  canFollow?: (s: SessionView) => boolean;
  /** Axe et compétence du programme, pour « Pourquoi cette séance ». */
  focus?: ProgramFocus;
  skill?: Skill;
  /** Ajuster une séance à venir (programme commencé) : un autre jour de sa semaine, d'autres exercices. */
  onMove?: (s: SessionView, to: Date) => void;
  onReplace?: (s: SessionView, indoor?: boolean) => void;
}) {
  const colors = useThemeColors();
  const [open, setOpen] = useState<number | null>(null);
  const [moving, setMoving] = useState<number | null>(null);
  const todayStart = new Date(new Date().setHours(0, 0, 0, 0));
  const label = number
    ? t("Semaine {n} · {date}", { n: number, date: week.weekStart.toLocaleDateString(LOCALE, { day: "numeric", month: "short" }) })
    : t("Semaine du {date}", { date: week.weekStart.toLocaleDateString(LOCALE, { day: "numeric", month: "short" }) });
  return (
    <View className={CARD} style={current ? { borderColor: colors.primary, borderWidth: 2 } : undefined}>
      <View className="gap-1">
        <View className="flex-row items-center gap-2">
          <Text className="flex-1 text-footnote font-bold uppercase tracking-wide text-muted">{label}</Text>
          {current ? (
            <View className="rounded-full bg-primary px-3 py-1">
              <Text className="text-caption font-bold text-on-primary">{t("Cette semaine")}</Text>
            </View>
          ) : null}
        </View>
        {/* La phase seulement quand elle change, en sous-titre : « Poser les bases » deux fois de suite n'apprend rien. */}
        {showPhase ? (
          <Text className="text-footnote text-muted">
            <Text className="text-footnote font-semibold text-text">{week.phase.title}</Text> · {week.phase.goal}
          </Text>
        ) : null}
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
        const verdict = check?.(s) ?? null;
        const skipped = verdict?.status === "skip";
        const state = mark?.(s) ?? null;
        const exercises = s.exerciseIds.map((id) => exerciseById(id)).filter((e): e is NonNullable<typeof e> => !!e);
        const icon = state === "done" ? "check-circle" : state === "next" ? "arrow-right-circle" : state ? "circle-outline" : s.type === "TRAVAIL_A_PIED" ? "shoe-print" : "horse-variant";
        const iconColor = state === "done" ? colors.success : state === "next" || !state ? colors.primary : colors.textMuted;
        const stateLabel = state === "done" ? t("faite") : state === "next" ? t("prochaine séance") : null;
        return (
          <View key={s.date.getTime()} className="gap-2">
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityState={{ expanded: isOpen }}
              accessibilityLabel={[dayName(s.date), SESSION_META[s.type].title, stateLabel].filter(Boolean).join(", ")}
              onPress={() => {
                hapticSelection();
                animateNextLayout();
                setOpen(isOpen ? null : s.date.getTime());
              }}
              className="min-h-11 flex-row items-center gap-3"
            >
              <MaterialCommunityIcons name={icon} size={24} color={iconColor} />
              <View className="flex-1">
                <Text className={`text-subhead ${state === "next" ? "font-semibold text-text" : state === "done" || state === "past" ? "text-muted" : "text-text"}`}>
                  {dayName(s.date)} · {SESSION_META[s.type].title}
                </Text>
                <Text className="text-footnote text-muted" style={skipped ? { textDecorationLine: "line-through" } : undefined}>
                  {verdict?.status === "lighter" ? Math.min(s.durationMin, verdict.maxDurationMin) : s.durationMin} min · {INTENSITY[verdict?.status === "lighter" ? verdict.maxIntensity : s.intensity]}
                </Text>
              </View>
              <MaterialCommunityIcons name={isOpen ? "chevron-up" : "chevron-down"} size={20} color={colors.textMuted} />
            </TouchableOpacity>
            {s.retest ? (
              <View className="flex-row items-center gap-2 pl-8">
                <MaterialCommunityIcons name="chart-line" size={16} color={colors.primary} />
                <Text className="flex-1 text-footnote text-link">{t("Même séance qu'en semaine 1 : pour voir le progrès")}</Text>
              </View>
            ) : null}
            {verdict && verdict.status !== "ok" ? (
              <View className="flex-row items-start gap-2 pl-8">
                <MaterialCommunityIcons name={skipped ? "medical-bag" : "feather"} size={16} color={colors.accent} />
                <Text className="flex-1 text-footnote text-text">
                  {skipped ? t("Pas cette séance : {reason}", { reason: verdict.reason }) : t("En plus léger : {reason}", { reason: verdict.reason })}
                </Text>
              </View>
            ) : null}
            {isOpen ? (
              <View className="flex-row items-start gap-2 pl-8">
                <MaterialCommunityIcons name="lightbulb-on-outline" size={16} color={colors.primary} />
                <Text className="flex-1 text-footnote text-text">
                  {sessionWhy({ type: s.type, retest: s.retest, firstOfWeek: week.sessions[0] === s, phase: week.phase, focus, skill })}
                </Text>
              </View>
            ) : null}
            {isOpen ? (
              detailed ? (
                <View className="gap-2 pl-8">
                  {exercises.map((e, k) => (
                    <View key={e.id} className="flex-row gap-2">
                      <Text className="w-4 text-footnote font-semibold text-muted">{k + 1}</Text>
                      <Text className="flex-1 text-footnote text-text">{e.title.replace(/\*\*/g, "")}</Text>
                    </View>
                  ))}
                  {(onMove || onReplace) && state !== "done" && s.date >= todayStart ? (
                    <View className="gap-2">
                      <View className="flex-row flex-wrap gap-2">
                        {onMove ? (
                          <TouchableOpacity
                            accessibilityRole="button"
                            accessibilityState={{ expanded: moving === s.date.getTime() }}
                            onPress={() => {
                              hapticSelection();
                              animateNextLayout();
                              setMoving(moving === s.date.getTime() ? null : s.date.getTime());
                            }}
                            className="min-h-11 flex-row items-center gap-2 rounded-full border border-border px-4"
                          >
                            <MaterialCommunityIcons name="calendar-arrow-right" size={16} color={colors.primary} />
                            <Text className="text-footnote font-semibold text-link">{t("Changer de jour")}</Text>
                          </TouchableOpacity>
                        ) : null}
                        {onReplace ? (
                          <TouchableOpacity
                            accessibilityRole="button"
                            onPress={() => {
                              hapticTap();
                              onReplace(s);
                            }}
                            className="min-h-11 flex-row items-center gap-2 rounded-full border border-border px-4"
                          >
                            <MaterialCommunityIcons name="shuffle-variant" size={16} color={colors.primary} />
                            <Text className="text-footnote font-semibold text-link">{t("Autres exercices")}</Text>
                          </TouchableOpacity>
                        ) : null}
                        {onReplace && s.type === "SORTIE_EXTERIEURE" ? (
                          <TouchableOpacity
                            accessibilityRole="button"
                            onPress={() => {
                              hapticTap();
                              onReplace(s, true);
                            }}
                            className="min-h-11 flex-row items-center gap-2 rounded-full border border-border px-4"
                          >
                            <MaterialCommunityIcons name="home-roof" size={16} color={colors.primary} />
                            <Text className="text-footnote font-semibold text-link">{t("Version manège")}</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                      {onMove && moving === s.date.getTime() ? (
                        <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup">
                          {Array.from({ length: 7 }, (_, k) => new Date(week.weekStart.getFullYear(), week.weekStart.getMonth(), week.weekStart.getDate() + k))
                            .filter((d) => d >= todayStart && !week.sessions.some((x) => x.date.toDateString() === d.toDateString()))
                            .map((d) => (
                              <TouchableOpacity
                                key={d.getTime()}
                                accessibilityRole="radio"
                                accessibilityState={{ checked: false }}
                                onPress={() => {
                                  hapticSelection();
                                  setMoving(null);
                                  onMove(s, d);
                                }}
                                className="min-h-11 justify-center rounded-full bg-highlight px-4"
                              >
                                <Text className="text-footnote font-semibold text-text">{dayName(d)}</Text>
                              </TouchableOpacity>
                            ))}
                        </View>
                      ) : null}
                    </View>
                  ) : null}
                  {exercises.length && !skipped && state !== "done" && (canFollow?.(s) ?? true) ? (
                    <TouchableOpacity
                      accessibilityRole="button"
                      onPress={() => {
                        hapticTap();
                        track("guided_session_from_program", { type: s.type });
                        router.push({ pathname: "/guided-session", params: { ids: s.exerciseIds.join(","), min: String(verdict?.status === "lighter" ? Math.min(s.durationMin, verdict.maxDurationMin) : s.durationMin), ...(horseId ? { horseId } : {}) } });
                      }}
                      className="min-h-11 flex-row items-center justify-center gap-2 self-start rounded-full bg-highlight px-4"
                    >
                      <MaterialCommunityIcons name="play" size={20} color={colors.primary} />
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

/** La frise du bloc : une case par semaine. Une semaine sans séance reste
 * neutre (jamais rouge) : un repos n'est pas un échec. */
function WeekStrip({ cells }: { cells: WeekCell[] }) {
  const colors = useThemeColors();
  const active = cells.filter((c) => c === "active").length;
  return (
    <View
      className="flex-row gap-1"
      accessible
      accessibilityLabel={t("Semaines actives : {n} / {total}", { n: active, total: cells.length })}
    >
      {cells.map((c, i) => (
        <View
          key={i}
          className="h-2 flex-1 rounded-full"
          style={{
            backgroundColor: c === "active" ? colors.primary : colors.border,
            opacity: c === "upcoming" ? 0.5 : 1,
            borderWidth: c === "current" ? 1 : 0,
            borderColor: colors.primary,
          }}
        />
      ))}
    </View>
  );
}

/**
 * Les semaines d'un programme, sans tout déplier : celle qui compte (cette
 * semaine, ou la première) et la suivante ; le reste derrière « Voir les … ».
 */
export function WeeksList({ weeks, from = 0, render }: { weeks: WeekView[]; from?: number; render: (w: WeekView, i: number, showPhase: boolean) => React.ReactNode }) {
  const [all, setAll] = useState(false);
  const start = Math.max(0, Math.min(from, weeks.length - 1));
  const shown = all ? weeks.map((w, i) => i) : [start, start + 1].filter((i) => i < weeks.length);
  const hidden = weeks.length - shown.length;
  return (
    <>
      {shown.map((i, k) => {
        const prev = k === 0 ? null : weeks[shown[k - 1]];
        return <View key={weeks[i].weekStart.getTime()}>{render(weeks[i], i, !prev || prev.phase.id !== weeks[i].phase.id)}</View>;
      })}
      {hidden > 0 ? (
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => {
            hapticSelection();
            animateNextLayout();
            setAll(true);
          }}
          className="min-h-11 items-center justify-center"
        >
          <Text className="text-subhead font-semibold text-link">{hidden === 1 ? t("Voir l'autre semaine") : t("Voir les {n} autres semaines", { n: hidden })}</Text>
        </TouchableOpacity>
      ) : null}
    </>
  );
}
