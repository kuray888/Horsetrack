import { useEffect, useMemo, useState } from "react";
import { WEEK_COACH_ENABLED } from "@/lib/features";
import { ActivityIndicator, TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { router } from "expo-router";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { FadeInView } from "@/components/FadeInView";
import { useThemeColors } from "@/theme/ThemeProvider";
import type { Horse } from "@/horses/store";
import { useSessions } from "@/sessions/store";
import { useSubscription } from "@/subscription/store";
import { openPaywall } from "@/subscription/paywall";
import { SESSION_META } from "@/lib/sessionContent";
import { track } from "@/lib/analytics";
import { hapticSuccess } from "@/lib/haptics";
import { animateNextLayout } from "@/lib/motion";
import { exerciseById } from "@/coach/exerciseLibrary";
import { buildConstraints } from "@/coach/constraints";
import { buildCoachFacts, dayDiff } from "@/coach/facts";
import { codeSuggestion, plannedSessionFromSuggestion, suggestionRequestBody, type CoachSuggestion } from "@/coach/suggestion";
import { fetchCoachStatus, requestSuggestion, type SuggestionResponse } from "@/coach/coachApi";
import { useCoachContext } from "@/coach/useCoachContext";
import { useCoachConsent } from "@/coach/useCoachConsent";
import { CoachMascot } from "@/components/CoachMascot";
import { useProgramBlocks } from "@/coach/programHistoryStore";
import { homeProgramRow } from "@/coach/programHistory";
import { blockProgress } from "@/coach/programBlock";
import { goalTitle } from "@/coach/programFocus";
import { useProgramGoal } from "@/coach/programGoalStore";
import { goalProgram, goalProgramTitle } from "@/coach/programGoal";
import { possibleFocuses } from "@/coach/program";
import { LANG, LOCALE, t } from "@/i18n";

const INTENSITY_LABEL = { LOW: t("légère"), MEDIUM: t("modérée"), HIGH: t("soutenue") } as const;

/** Réponses déjà reçues, par cheval et par jour : la carte se remonte à
 * chaque passage sur l'Accueil sans redemander. */
const memory = new Map<string, SuggestionResponse>();
const pending = new Set<string>();

function dayLabel(targetDate: string): string {
  const [y, m, d] = targetDate.split("-").map(Number);
  const diff = dayDiff(new Date(), new Date(y, m - 1, d));
  if (diff <= 0) return t("Aujourd'hui");
  if (diff === 1) return t("Demain");
  return new Date(y, m - 1, d).toLocaleDateString(LOCALE, { weekday: "long" });
}

/**
 * « Ton coach » (Accueil, sous « Aujourd'hui ») : la prochaine séance du
 * cheval actif. Compte gratuit : la suggestion calculée par l'app, sans
 * explication du coach. Premium : choisie et expliquée par le coach (une
 * fois par jour), avec « Planifier ». Coach en pause : la suggestion de
 * l'app, dite comme telle.
 */
export function CoachCard({ horse }: { horse: Horse }) {
  const colors = useThemeColors();
  const { isActiveOrTrialing } = useSubscription();
  const { addSession } = useSessions();
  const ctx = useCoachContext(horse);
  // Le carnet n'est envoyé à l'IA qu'avec l'accord de l'utilisateur (cf. coach/consent.ts).
  const { granted } = useCoachConsent();
  const [planned, setPlanned] = useState(false);
  // Compte gratuit : questions offertes au coach (lu une fois, sans donnée du cheval).
  const [freeLeft, setFreeLeft] = useState<number | null>(null);
  useEffect(() => {
    if (isActiveOrTrialing) return;
    let cancelled = false;
    fetchCoachStatus().then((st) => {
      if (!cancelled) setFreeLeft(st?.freeQuestionsLeft ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, [isActiveOrTrialing]);
  const [showExercises, setShowExercises] = useState(false);
  // Le programme, mis en avant (décision du 2026-12-11) : le bloc en cours ou l'invitation.
  const programBlocks = useProgramBlocks();
  const [today] = useState(() => new Date());
  const programRow = WEEK_COACH_ENABLED ? homeProgramRow(programBlocks, horse.id, today) : null;
  const programProgress = programRow?.kind === "running" && ctx ? blockProgress(programRow.block, ctx.sessions, today) : null;
  // Son objectif choisi à l'onboarding : l'invitation propose directement son programme.
  const goal = useProgramGoal(horse.id);
  const goalPlan =
    goal && ctx && programRow?.kind === "discover"
      ? goalProgram(goal, { discipline: horse.discipline ?? null, reopening: horse.fitnessLevel === "REOPENING", possible: possibleFocuses(ctx) })
      : null;
  // Incrémenté à l'arrivée d'une réponse : la réponse elle-même est lue dans
  // `memory`, pendant le rendu.
  const [, setVersion] = useState(0);

  const computed = useMemo(() => {
    if (!ctx) return null;
    const facts = buildCoachFacts(ctx);
    const constraints = buildConstraints(facts);
    return { facts, constraints, fallback: codeSuggestion(facts, constraints) };
  }, [ctx]);

  const key = computed ? `${horse.id}:${computed.facts.today}` : null;
  const response = key ? (memory.get(key) ?? null) : null;
  const loading = isActiveOrTrialing && granted === true && !!key && !response;

  useEffect(() => {
    // Un échec réseau n'est pas gardé pour la journée : nouvel essai au
    // prochain affichage de la carte.
    if (!isActiveOrTrialing || granted !== true || !computed || !key || pending.has(key)) return;
    if (memory.has(key) && memory.get(key)?.status !== "network") return;
    pending.add(key);
    requestSuggestion({ horseId: horse.id, ...suggestionRequestBody(computed.facts, computed.constraints, LANG) })
      .then((r) => {
        memory.set(key, r);
        animateNextLayout();
        setVersion((v) => v + 1);
      })
      .finally(() => pending.delete(key));
    // Une demande par cheval et par jour : `computed` change à chaque saisie,
    // la clé seulement quand le jour ou le cheval change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActiveOrTrialing, granted, key]);

  if (!computed) return null;
  const s: CoachSuggestion = response?.suggestion ?? computed.fallback;
  const paused = isActiveOrTrialing && (response?.status === "unavailable" || response?.status === "network");
  const quota = response?.status === "quota";
  const exercises = s.exerciseIds.map((id) => exerciseById(id)).filter((e): e is NonNullable<typeof e> => !!e);

  function plan() {
    const session = plannedSessionFromSuggestion(s);
    if (!session || planned) return;
    addSession({ ...session, horseId: horse.id, time: "", customActivityLabel: null }, { source: "coach" });
    hapticSuccess();
    animateNextLayout();
    setPlanned(true);
    track("coach_session_planned", { source: s.source, type: s.sessionType });
  }

  return (
    <FadeInView delay={90}>
      <View className="gap-3 rounded-card border border-border bg-surface p-5 shadow-card">
        <View className="flex-row items-center gap-2">
          <CoachMascot size={36} />
          <Text className="flex-1 text-subhead font-bold uppercase tracking-wide text-primary" accessibilityRole="header">
            {t("Gin, ton coach IA")}
          </Text>
          {loading ? <ActivityIndicator size="small" color={colors.textMuted} /> : null}
        </View>

        <View className="gap-1">
          <Text className="text-footnote font-semibold uppercase tracking-wide text-muted">{dayLabel(s.targetDate)}</Text>
          <Text className="text-body font-bold text-text">
            {s.rest || !s.sessionType
              ? t("Repos")
              : t("{title} · {duration} min · {intensity}", {
                  title: SESSION_META[s.sessionType].title,
                  duration: s.durationMin,
                  intensity: INTENSITY_LABEL[s.intensity],
                })}
          </Text>
          {isActiveOrTrialing && granted === false ? (
            <Text className="text-subhead leading-5 text-muted">{t("Suggestion calculée d'après ses séances, sa santé et tes concours. Autorise le coach IA pour qu'il l'explique.")}</Text>
          ) : isActiveOrTrialing ? (
            <Text className="text-subhead leading-5 text-text">{s.reason}</Text>
          ) : (
            <Text className="text-subhead leading-5 text-muted">{t("Suggestion calculée d'après ses séances, sa santé et tes concours.")}</Text>
          )}
          {paused ? (
            <Text className="text-footnote text-muted">{t("Le coach fait une pause : voici la suggestion calculée par l'app.")}</Text>
          ) : quota ? (
            <Text className="text-footnote text-muted">{t("Suggestion du coach déjà donnée aujourd'hui pour tes chevaux : voici celle de l'app.")}</Text>
          ) : null}
        </View>

        {exercises.length > 0 ? (
          <View className="gap-2">
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityState={{ expanded: showExercises }}
              onPress={() => {
                animateNextLayout();
                setShowExercises((v) => !v);
              }}
              className="flex-row items-center gap-1"
              hitSlop={6}
            >
              <Text className="text-subhead font-semibold text-link">
                {showExercises ? t("Masquer les exercices") : t("Voir les {n} exercices", { n: exercises.length })}
              </Text>
              <MaterialCommunityIcons name={showExercises ? "chevron-up" : "chevron-down"} size={16} color={colors.accent} />
            </TouchableOpacity>
            {showExercises
              ? exercises.map((e) => (
                  <Text key={e.id} className="text-subhead leading-5 text-text">
                    • {e.title.replace(/\*\*/g, "")}
                  </Text>
                ))
              : null}
          </View>
        ) : null}

        <View className="flex-row flex-wrap items-center gap-3">
          {!s.rest ? (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityState={{ disabled: planned }}
              disabled={planned}
              onPress={plan}
              activeOpacity={0.85}
              className={`flex-row items-center gap-2 rounded-full px-4 py-2 ${planned ? "bg-success/15" : "bg-primary"}`}
            >
              <MaterialCommunityIcons
                name={planned ? "check" : "calendar-plus"}
                size={16}
                color={planned ? colors.success : colors.textOnPrimary}
              />
              <Text className={`text-subhead font-bold ${planned ? "text-success" : "text-on-primary"}`}>
                {planned ? t("Planifiée") : t("Planifier")}
              </Text>
            </TouchableOpacity>
          ) : null}
          {isActiveOrTrialing ? (
            <TouchableOpacity accessibilityRole="button" onPress={() => router.push("/coach")} hitSlop={6} testID="coach-open">
              <Text className="text-subhead font-semibold text-link">
                {granted === false ? t("Activer le coach IA") : t("Pose une question sur ton cheval")}
              </Text>
            </TouchableOpacity>
          ) : freeLeft !== null && freeLeft > 0 ? (
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => {
                track("coach_free_opened", { left: freeLeft });
                router.push("/coach");
              }}
              hitSlop={6}
            >
              <Text className="text-subhead font-semibold text-link">
                {freeLeft === 1
                  ? t("Pose une question au coach : 1 offerte")
                  : t("Pose une question au coach : {n} offertes", { n: freeLeft })}
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => openPaywall("coach", { feature: "coach_card", horseId: horse.id })}
              hitSlop={6}
            >
              <Text className="text-subhead font-semibold text-link">{t("Pourquoi cette séance ? Ton coach l'explique avec Premium")}</Text>
            </TouchableOpacity>
          )}
        </View>
        {/* Toute la semaine préparée (coach de la semaine, 1.4.0). */}
        {WEEK_COACH_ENABLED ? (
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => router.navigate("/(tabs)/coaching")}
            className="flex-row items-center gap-2 border-t border-border pt-3"
            testID="coach-week-open"
          >
            <MaterialCommunityIcons name="calendar-week" size={20} color={colors.primary} />
            <Text className="flex-1 text-subhead font-semibold text-link">{t("Voir toute sa semaine")}</Text>
            <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textMuted} />
          </TouchableOpacity>
        ) : null}
        {programRow ? (
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => {
              track("coach_program_entry", { from: "home", state: programRow.kind, goal: goal ?? "" });
              if (programRow.kind === "running") router.push({ pathname: "/program", params: { block: programRow.block.id } });
              else if (goalPlan && goalPlan.kind !== "competition")
                router.push({ pathname: "/program", params: { horse: horse.id, kind: goalPlan.kind, ...(goalPlan.kind === "focus" ? { focus: goalPlan.focus } : {}) } });
              else router.push({ pathname: "/programs", params: { horse: horse.id } });
            }}
            className="flex-row items-center gap-2 border-t border-border pt-3"
            testID="coach-program-open"
          >
            <MaterialCommunityIcons name={programRow.kind === "running" ? "progress-check" : "calendar-star"} size={20} color={colors.primary} />
            <View className="flex-1">
              <Text className="text-subhead font-semibold text-link">
                {programRow.kind === "running"
                  ? goalTitle(programRow.block.kind === "fitness" ? "fitness" : "focus", programRow.block.focus, horse.name)
                  : programRow.kind === "next"
                    ? t("Choisir son prochain programme")
                    : goalPlan
                      ? t("Son programme : {program}", { program: goalProgramTitle(goalPlan) })
                      : t("Un programme de plusieurs semaines pour {name}", { name: horse.name })}
              </Text>
              <Text className="text-footnote text-muted">
                {programProgress
                  ? t("Semaine {week} sur {total} · séances faites : {done} / {planned}", {
                      week: programProgress.week,
                      total: programProgress.totalWeeks,
                      done: programProgress.done,
                      planned: programProgress.planned,
                    })
                  : t("Ne monte plus à l'aveugle : chaque séance est préparée pour lui.")}
              </Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textMuted} />
          </TouchableOpacity>
        ) : null}
      </View>
    </FadeInView>
  );
}
