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
import { RETEST_RESULTS, type ProgramBlock, type RetestResult } from "@/coach/programHistory";
import { recordProgramBlock } from "@/coach/programHistoryStore";
import { adaptBlock, blockProgress, blockSessionCheck, retestAsked, blockState, blockWeekStrip, blockSummary, blockWeeksView, type SessionCheck, type SessionView, type WeekCell, type WeekView } from "@/coach/programBlock";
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
  horse: { id: string; name: string; sharedRole?: unknown };
  ctx: NonNullable<ReturnType<typeof useCoachContext>>;
  availability: { weekdays: number[]; minutes: number; target: number };
  premium: boolean;
  canPlan: boolean;
  now: Date;
  addToPlanning: (list: SessionView[], title: string) => number;
  /** Remplace au planning les séances à venir du bloc ; renvoie le nombre ajouté. */
  replacePlanned: (old: ProgramBlock, cut: Date, fresh: SessionView[], title: string) => number;
  lock: (feature: string) => void;
  /** Enregistre le bloc modifié ; l'aperçu de dev passe une fonction qui ne garde rien. */
  record?: (block: ProgramBlock) => void;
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

  function addRest() {
    if (!premium) return lock("coach_program_block");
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
          record({ ...block, status: "abandoned" });
          track("program_block_stopped", { kind, week: progress.week, weeks: progress.totalWeeks });
          router.back();
        },
      },
    ]);
  }

  return (
    <Screen edges={["top", "bottom"]} header={<ModalHeader title={title} titleAccent={kind === "fitness" ? horse.name : null} onClose={() => router.back()} />}>
      {state === "finished" ? (
        <FadeInView>
          <View className={`${CARD} items-center`}>
            <CoachMascot size={72} talkKey={block.id} />
            {/* Jamais de faux bravo ni de reproche : sans séance notée, on repart simplement. */}
            <Text className="text-center font-display text-title2 text-text">{summary.done > 0 ? t("Bloc terminé : bravo à vous deux") : t("Bloc terminé")}</Text>
            <Text className="text-center text-subhead text-muted">
              {summary.done === 0
                ? t("Aucune séance notée pendant ce bloc : le suivant repart de là où vous en êtes.")
                : summary.done === 1
                  ? t("1 séance faite avec {name} pendant ce bloc.", { name: horse.name })
                  : t("{n} séances faites avec {name} pendant ce bloc.", { n: summary.done, name: horse.name })}
            </Text>
          </View>
        </FadeInView>
      ) : null}
      <View className={CARD}>
        <Text className="text-footnote font-bold uppercase tracking-wide text-muted">
          {state === "finished" ? t("Bloc terminé") : t("Semaine {week} sur {total}", { week: progress.week, total: progress.totalWeeks })}
        </Text>
        <Text className="font-display text-title3 text-text">{t("Séances faites : {done} / {planned}", { done: progress.done, planned: progress.planned })}</Text>
        <WeekStrip cells={blockWeekStrip(block, ctx.sessions, now)} />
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

      <WeeksList
        weeks={weeks}
        from={state === "active" ? progress.week - 1 : 0}
        render={(w, i, showPhase) => (
          <FadeInView delay={Math.min(60 + i * 20, 200)}>
            <WeekBlock
              week={w}
              number={i + 1}
              showPhase={showPhase}
              detailed={premium}
              onLocked={() => lock("coach_program_block")}
              current={state === "active" && i === progress.week - 1}
              check={state === "active" ? (s) => (s.date >= today ? blockSessionCheck(s, ctx) : null) : undefined}
              horseId={horse.id}
            />
          </FadeInView>
        )}
      />

      {(state === "active" || state === "paused") && canPlan ? (
        <TouchableOpacity accessibilityRole="button" onPress={stop} className="min-h-11 items-center justify-center">
          <Text className="text-subhead font-semibold text-danger">{t("Arrêter ce bloc")}</Text>
        </TouchableOpacity>
      ) : null}
      <Text className="text-footnote text-muted">{t("Un repère préparé par l'app : ton enseignant et ton vétérinaire ont le dernier mot.")}</Text>
    </Screen>
  );
}

const RETEST_LABEL: Record<RetestResult, () => string> = {
  better: () => t("Mieux"),
  same: () => t("Pareil"),
  worse: () => t("Moins bien"),
};
const RETEST_ANSWER: Record<RetestResult, () => string> = {
  better: () => t("Noté : le prochain bloc commencera un cran plus haut."),
  same: () => t("Noté : le prochain bloc garde ce niveau."),
  worse: () => t("Noté : le prochain bloc reprendra plus simple, pour consolider."),
};

/** « Par rapport à la semaine 1 ? » après la séance de reprise : un toucher,
 * qui règle la difficulté de départ du bloc suivant (nextLevelShift). */
function RetestCard({ value, name, onChoose }: { value: RetestResult | null; name: string; onChoose: (r: RetestResult) => void }) {
  const colors = useThemeColors();
  return (
    <View className={CARD}>
      <View className="flex-row items-center gap-2">
        <MaterialCommunityIcons name="chart-line" size={20} color={colors.primary} />
        <Text className="flex-1 text-subhead font-semibold text-text">{t("Les exercices de la semaine 1, refaits : c'était comment pour {name} ?", { name })}</Text>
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
  horseId,
  number,
  showPhase = true,
}: {
  week: WeekView;
  /** Rang de la semaine dans le programme (« Semaine 2 · 21 déc. »). */
  number?: number;
  /** Titre et but de la phase : seulement quand elle change d'une semaine à l'autre. */
  showPhase?: boolean;
  /** Cheval de la séance guidée (son nom, « Comment c'était ? »). */
  horseId?: string;
  detailed: boolean;
  onLocked: () => void;
  current?: boolean;
  /** Séance d'un bloc revérifiée avec les règles de son jour (null : passée). */
  check?: (s: SessionView) => SessionCheck | null;
}) {
  const colors = useThemeColors();
  const [open, setOpen] = useState<number | null>(null);
  return (
    <View className={CARD} style={current ? { borderColor: colors.primary } : undefined}>
      <View className="gap-1">
        <Text className="text-footnote font-bold uppercase tracking-wide text-muted">
          {current
            ? t("Cette semaine")
            : number
              ? t("Semaine {n} · {date}", { n: number, date: week.weekStart.toLocaleDateString(LOCALE, { day: "numeric", month: "short" }) })
              : t("Semaine du {date}", { date: week.weekStart.toLocaleDateString(LOCALE, { day: "numeric", month: "short" }) })}
        </Text>
        {/* La phase seulement quand elle change : « Poser les bases » deux fois de suite n'apprend rien. */}
        {showPhase ? (
          <>
            <Text className="font-display text-title3 text-text">{week.phase.title}</Text>
            <Text className="text-subhead text-muted">{week.phase.goal}</Text>
          </>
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
        const exercises = s.exerciseIds.map((id) => exerciseById(id)).filter((e): e is NonNullable<typeof e> => !!e);
        return (
          <View key={s.date.getTime()} className="gap-2">
            <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded: isOpen }} onPress={() => setOpen(isOpen ? null : s.date.getTime())} className="flex-row items-center gap-3">
              <MaterialCommunityIcons name={s.type === "TRAVAIL_A_PIED" ? "shoe-print" : "horse-variant"} size={20} color={colors.primary} />
              <Text className="flex-1 text-subhead text-text">
                {dayName(s.date)} · {SESSION_META[s.type].title}
              </Text>
              <Text className="text-footnote text-muted" style={skipped ? { textDecorationLine: "line-through" } : undefined}>
                {verdict?.status === "lighter" ? Math.min(s.durationMin, verdict.maxDurationMin) : s.durationMin} min ·{" "}
                {INTENSITY[verdict?.status === "lighter" ? verdict.maxIntensity : s.intensity]}
              </Text>
            </TouchableOpacity>
            {s.retest ? (
              <View className="flex-row items-center gap-2 pl-8">
                <MaterialCommunityIcons name="chart-line" size={16} color={colors.primary} />
                <Text className="flex-1 text-footnote text-link">{t("Les exercices de la semaine 1 : pour voir le progrès")}</Text>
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
              detailed ? (
                <View className="gap-1 pl-8">
                  {exercises.map((e) => (
                    <Text key={e.id} className="text-footnote text-text">
                      • {e.title.replace(/\*\*/g, "")}
                    </Text>
                  ))}
                  {exercises.length && !skipped ? (
                    <TouchableOpacity
                      accessibilityRole="button"
                      onPress={() => {
                        hapticTap();
                        track("guided_session_from_program", { type: s.type });
                        router.push({ pathname: "/guided-session", params: { ids: s.exerciseIds.join(","), min: String(verdict?.status === "lighter" ? Math.min(s.durationMin, verdict.maxDurationMin) : s.durationMin), ...(horseId ? { horseId } : {}) } });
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
