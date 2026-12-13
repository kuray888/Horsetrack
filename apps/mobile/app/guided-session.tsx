import { useMemo, useState } from "react";
import { Alert, ScrollView, Pressable, TouchableOpacity, View } from "react-native";
import { CoachMascot } from "@/components/CoachMascot";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useKeepAwake } from "expo-keep-awake";
import { Text } from "@/components/AppText";
import { BackButton } from "@/components/BackButton";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { PrimaryButton } from "@/components/onboarding";
import { CircularProgress } from "@/components/CircularProgress";
import { useThemeColors } from "@/theme/ThemeProvider";
import { guidedSteps, sessionOverview, stepSpeech } from "@/coach/guided";
import { remainingSeconds } from "@/coach/guidedRunnerLogic";
import {
  clearGuidedRun,
  extendGuidedStep,
  finishGuidedRun,
  goToGuidedStep,
  setGuidedVoice,
  startGuidedRun,
  toggleGuidedPause,
  useGuidedRun,
} from "@/coach/guidedRunner";
import { useNow } from "@/rides/useRide";
import { GuidedStepList, PHASE_LABEL, StepDetail } from "@/coach/components/GuidedStepList";
import { useSessions } from "@/sessions/store";
import { useHorseRights } from "@/horses/useHorseRights";
import { exerciseById, SESSION_TYPE_INFO } from "@/coach/exerciseLibrary";
import { celebrateSave } from "@/today/saveRewardStore";
import { speak, voiceAvailable } from "@/lib/voice";
import { useHorses } from "@/horses/store";
import { VOICE_GUIDE_ENABLED } from "@/lib/features";
import { hapticSelection, hapticSuccess, hapticTap } from "@/lib/haptics";
import { animateNextLayout } from "@/lib/motion";
import { track } from "@/lib/analytics";
import { FeelChips } from "@/today/components/FeelChips";
import { t } from "@/i18n";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, s % 60)).padStart(2, "0")}`;

/** Minutes ajoutées par « + 2 min » : un exercice qui dure plus que prévu. */
const EXTEND_SECONDS = 120;

/**
 * Séance guidée (coach de la semaine, 1.4.0) : d'abord l'APERÇU de la séance
 * (les exercices, leur durée, le matériel, de quoi les lire avant de monter),
 * puis les exercices une étape à la fois avec leur minuteur ; l'écran reste
 * allumé. À l'écoute (VOICE_GUIDE_ENABLED) : la séance est présentée, chaque
 * étape est lue à voix haute, le changement de temps d'un exercice (« 8 min
 * pas + 7 min trot ») est annoncé, puis « encore une minute » et la suite —
 * le téléphone peut rester dans la poche. Une durée devinée (aucune minute
 * dans le titre) est dite « environ » et se prolonge de 2 min. Le minuteur se
 * recalcule depuis l'heure de fin : une pause de l'app ne le fausse pas.
 * Paramètres : `ids` (exercices, séparés par des virgules), `sessionId`
 * (séance prévue à marquer faite à la fin).
 */
export default function GuidedSessionScreen() {
  useKeepAwake();
  const colors = useThemeColors();
  const params = useLocalSearchParams<{ ids?: string; sessionId?: string; horseId?: string; min?: string }>();
  const { sessions, toggleCompleted, addSession } = useSessions();
  const rights = useHorseRights();
  const idsKey = params.ids ?? "";
  const live = useGuidedRun();
  // La séance en cours, si c'est celle-ci (on peut quitter l'écran et revenir).
  const active = live && live.ids === idsKey ? live : null;
  const sessionId = active?.sessionId ?? params.sessionId ?? null;
  const session = sessions.find((s) => s.id === sessionId) ?? null;
  // La limite du jour (minutes) : la séance guidée ne la dépasse jamais (coach/guided.ts).
  const limitMin = Number(params.min) > 0 ? Number(params.min) : null;
  const steps = useMemo(() => guidedSteps(idsKey.split(",").filter(Boolean), limitMin), [idsKey, limitMin]);
  const overview = useMemo(() => sessionOverview(steps), [steps]);
  const canSpeak = VOICE_GUIDE_ENABLED && voiceAvailable();

  const [showList, setShowList] = useState(false);
  const [voicePref, setVoicePref] = useState(canSpeak);
  // Mode poche : écran noir qui ignore les touchers (téléphone dans la
  // poche), déverrouillé par un appui long. Minuteur et voix continuent.
  const [pocket, setPocket] = useState(false);
  const started = !!active;
  const done = !!active?.done;
  const running = !!active?.running;
  const voice = active ? active.voice : voicePref;
  const index = active?.index ?? 0;
  const now = useNow(running);
  const remaining = active ? remainingSeconds(active, now) : (steps[0]?.seconds ?? 0);
  const total = active?.total ?? steps[0]?.seconds ?? 0;
  const step = steps[index];

  const { horses } = useHorses();
  const horseId = active?.horseId ?? session?.horseId ?? params.horseId ?? null;
  const horseName = horses.find((h) => h.id === horseId)?.name ?? "";
  function start() {
    hapticSuccess();
    animateNextLayout();
    track("guided_session_started", { steps: steps.length, voice, from_session: !!session, minutes: overview.minutes });
    startGuidedRun({ ids: idsKey, steps, horseId, horseName, sessionId, voice: voicePref });
  }

  function toggleVoice() {
    hapticSelection();
    if (!active) {
      setVoicePref((v) => !v);
      return;
    }
    if (!voice && step) speak(stepSpeech(step, index, steps.length));
    setGuidedVoice(!voice);
  }

  function togglePause() {
    hapticTap();
    toggleGuidedPause();
  }

  function go(delta: number) {
    const next = index + delta;
    if (next < 0) return;
    hapticSelection();
    if (next >= steps.length) finishGuidedRun();
    else goToGuidedStep(next);
  }

  /** « + 2 min » : l'exercice dure plus que prévu. */
  function extend() {
    hapticSelection();
    track("guided_session_extended", { estimated: step.estimated });
    extendGuidedStep(EXTEND_SECONDS);
  }

  // Séance lancée sans séance au planning (gros bouton de l'Accueil, semaine du
  // programme) : « Noter la séance » en crée une, faite, d'après les exercices
  // (audit du 2026-12-12 : sinon rien n'était noté et le programme ne la comptait pas).
  const firstType = exerciseById(idsKey.split(",")[0] ?? "")?.type ?? null;
  const today = new Date();
  const doneToday = !!horseId && sessions.some((s) => s.horseId === horseId && s.completed && s.activityType !== "repos" && s.date.toDateString() === today.toDateString());
  const canNote = !session && !!horseId && !!firstType && !doneToday && (rights.can(horseId, "manage_sessions") || rights.can(horseId, "own_sessions"));

  function markDone() {
    if (session && !session.completed) {
      toggleCompleted(session.id);
      if (session.horseId) celebrateSave("session", session.horseId);
    } else if (canNote && horseId && firstType) {
      addSession(
        {
          activityType: SESSION_TYPE_INFO[firstType].activity,
          customActivityLabel: null,
          date: today,
          time: "",
          durationMinutes: overview.minutes || limitMin,
          intensity: "medium",
          notes: steps.map((x) => `• ${exerciseById(x.id)?.title ?? x.title}`).join("\n"),
        },
        { source: "coach" }
      );
      celebrateSave("session", horseId);
    }
    hapticSuccess();
    clearGuidedRun();
    router.back();
  }

  if (steps.length === 0) {
    return (
      <SafeAreaView className="flex-1 gap-4 bg-background px-5 pt-4">
        <BackButton />
        <Text className="text-body text-muted">{t("Cette séance n'a pas d'exercices à suivre pas à pas.")}</Text>
      </SafeAreaView>
    );
  }

  if (done) {
    return (
      <SafeAreaView className="flex-1 bg-background">
       <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", alignItems: "center", gap: 16, paddingHorizontal: 24, paddingVertical: 16 }}>
        <CoachMascot size={96} mood="happy" talkKey="done" />
        <Text className="text-center font-display text-title2 text-text" accessibilityRole="header">
          {t("Séance terminée")}
        </Text>
        <Text className="text-center text-body text-muted">{t("Bravo à vous deux. Un petit pas de plus pour sa semaine.")}</Text>
        {horseId ? (
          <View className="w-full rounded-card bg-surface p-4">
            <FeelChips horseId={horseId} horseName={horseName} source="guided" askWorkOn />
          </View>
        ) : null}
        <View className="w-full gap-2">
          <PrimaryButton label={session && !session.completed ? t("C'est fait") : canNote ? t("Noter la séance") : t("Fermer")} onPress={markDone} />
        </View>
       </ScrollView>
      </SafeAreaView>
    );
  }

  // L'aperçu : toute la séance à lire avant de monter.
  if (!started) {
    return (
      <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
        <View className="flex-row items-center gap-3 px-5 pt-2">
          <BackButton />
        </View>
        <ScrollView className="flex-1" contentContainerClassName="gap-6 px-5 py-4">
          <View className="flex-row items-center gap-3">
            <CoachMascot size={64} talkKey="overview" />
            <View className="flex-1 gap-1">
              <Text className="font-display text-title2 text-text" accessibilityRole="header">
                {horseName ? t("La séance de {name}", { name: horseName }) : t("Ta séance")}
              </Text>
              <Text className="text-subhead text-muted">
                {t("{n} exercices · environ {minutes} min", { n: overview.count, minutes: overview.minutes })}
              </Text>
            </View>
          </View>
          {overview.equipment.length > 0 ? (
            <View className="flex-row items-start gap-3 rounded-card bg-highlight p-4">
              <MaterialCommunityIcons name="bag-personal-outline" size={20} color={colors.primary} />
              <Text className="flex-1 text-subhead text-text">{t("À prévoir : {items}", { items: overview.equipment.join(", ") })}</Text>
            </View>
          ) : null}
          <GuidedStepList steps={steps} />
          <View className="flex-row items-start gap-3 rounded-card bg-highlight p-4">
            <MaterialCommunityIcons name="shield-check-outline" size={20} color={colors.primary} />
            <Text className="flex-1 text-footnote text-text">
              {t("Arrête la séance s'il boite, souffle fort ou semble mal à l'aise. Un repère préparé par l'app : ton enseignant et ton vétérinaire ont le dernier mot.")}
            </Text>
          </View>
        </ScrollView>
        <View className="gap-3 px-5 pb-2 pt-3">
          {canSpeak ? (
            <TouchableOpacity
              onPress={toggleVoice}
              accessibilityRole="switch"
              accessibilityState={{ checked: voice }}
              accessibilityLabel={t("Lire la séance à voix haute")}
              className="min-h-11 flex-row items-center gap-3 rounded-field border border-border bg-surface px-4"
            >
              <MaterialCommunityIcons name={voice ? "headphones" : "headphones-off"} size={24} color={voice ? colors.primary : colors.textMuted} />
              <View className="flex-1">
                <Text className="text-subhead font-semibold text-text">{t("Gin te guide à voix haute")}</Text>
                <Text className="text-footnote text-muted">{t("Téléphone dans la poche : il annonce chaque exercice et les changements.")}</Text>
              </View>
              <MaterialCommunityIcons name={voice ? "toggle-switch" : "toggle-switch-off-outline"} size={28} color={voice ? colors.primary : colors.textMuted} />
            </TouchableOpacity>
          ) : null}
          <PrimaryButton label={t("Commencer la séance")} onPress={start} testID="guided-start" />
        </View>
      </SafeAreaView>
    );
  }

  const next = steps[index + 1];

  /** « Retour » pendant la séance : la laisser tourner, ou l'arrêter sans
   * rien noter (décision du 2026-12-13 : sinon la seule fin notait la séance). */
  function leave() {
    hapticSelection();
    Alert.alert(t("Quitter la séance ?"), t("Elle peut continuer pendant que tu regardes autre chose."), [
      { text: t("Continuer en arrière-plan"), onPress: () => router.back() },
      {
        text: t("Arrêter sans noter"),
        style: "destructive",
        onPress: () => {
          track("guided_session_stopped", { step: index + 1, steps: steps.length });
          clearGuidedRun();
          router.back();
        },
      },
      { text: t("Annuler"), style: "cancel" },
    ]);
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <View className="flex-row items-center gap-3 px-5 pt-2">
        <BackButton onPress={leave} />
        <Text className="flex-1 text-footnote font-semibold text-muted">
          {t("Étape {n} sur {total}", { n: index + 1, total: steps.length })} · {PHASE_LABEL()[step.phase]}
        </Text>
        <TouchableOpacity
          onPress={() => {
            hapticSelection();
            animateNextLayout();
            setShowList((v) => !v);
          }}
          accessibilityRole="button"
          accessibilityState={{ expanded: showList }}
          accessibilityLabel={t("Voir tous les exercices")}
          className={`h-11 w-11 items-center justify-center rounded-full ${showList ? "bg-primary" : "bg-surface"}`}
        >
          <MaterialCommunityIcons name="format-list-numbered" size={20} color={showList ? colors.textOnPrimary : colors.textMuted} />
        </TouchableOpacity>
        {canSpeak ? (
          <TouchableOpacity
            onPress={toggleVoice}
            accessibilityRole="switch"
            accessibilityState={{ checked: voice }}
            accessibilityLabel={t("Lire la séance à voix haute")}
            className={`h-11 w-11 items-center justify-center rounded-full ${voice ? "bg-primary" : "bg-surface"}`}
          >
            <MaterialCommunityIcons name={voice ? "headphones" : "headphones-off"} size={20} color={voice ? colors.textOnPrimary : colors.textMuted} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Une barre par exercice : où j'en suis dans la séance, d'un coup d'œil. */}
      <View className="flex-row gap-1 px-5 pt-3" accessible accessibilityLabel={t("Étape {n} sur {total}", { n: index + 1, total: steps.length })}>
        {steps.map((s, i) => (
          <View key={s.id + i} className="h-1.5 flex-1 rounded-full" style={{ backgroundColor: i <= index ? colors.primary : colors.border, opacity: i < index ? 0.55 : 1 }} />
        ))}
      </View>

      {showList ? (
        <ScrollView className="flex-1" contentContainerClassName="gap-4 px-5 py-4">
          <GuidedStepList
            steps={steps}
            current={index}
            onSelect={(i) => {
              setShowList(false);
              goToGuidedStep(i);
            }}
          />
        </ScrollView>
      ) : (
        <ScrollView className="flex-1" contentContainerClassName="gap-5 px-6 py-4">
          <Text className="font-display text-title2 text-text" accessibilityRole="header">
            {step.title}
          </Text>
          <StepDetail step={step} />
          {next ? (
            <View className="flex-row items-center gap-3 rounded-card bg-highlight p-4">
              <MaterialCommunityIcons name="arrow-right-circle-outline" size={20} color={colors.primary} />
              <Text className="flex-1 text-subhead text-text">{t("Ensuite : {title}", { title: next.title })}</Text>
            </View>
          ) : null}
        </ScrollView>
      )}

      {/* Le compte à rebours dans un anneau : le temps de l'exercice, d'un coup d'œil. */}
      <View className="items-center gap-1 px-6 pb-1" accessible accessibilityLabel={t("Temps restant : {time}", { time: clock(remaining) })} accessibilityLiveRegion="polite">
        <CircularProgress
          progress={Math.max(0, total - remaining) / Math.max(1, total)}
          size={148}
          strokeWidth={10}
          trackColor={colors.highlight}
          progressColor={running ? colors.primary : colors.textMuted}
        >
          <Text className="font-display text-3xl text-text" style={{ fontVariant: ["tabular-nums"] }}>
            {clock(remaining)}
          </Text>
          <Text className="text-footnote text-muted">{running ? (step.estimated ? t("durée estimée") : t("restant")) : t("En pause")}</Text>
        </CircularProgress>
      </View>

      <View className="flex-row items-center justify-center gap-3 px-5 pb-1 pt-2">
        {voice ? (
          <TouchableOpacity
            onPress={() => {
              hapticTap();
              speak(stepSpeech(step, index, steps.length));
            }}
            accessibilityRole="button"
            className="min-h-11 flex-row items-center gap-2 rounded-full bg-highlight px-4"
          >
            <MaterialCommunityIcons name="replay" size={20} color={colors.primary} />
            <Text className="text-subhead font-semibold text-link">{t("Répéter")}</Text>
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity onPress={extend} accessibilityRole="button" accessibilityLabel={t("Ajouter 2 minutes")} className="min-h-11 flex-row items-center gap-2 rounded-full bg-highlight px-4">
          <MaterialCommunityIcons name="timer-plus-outline" size={20} color={colors.primary} />
          <Text className="text-subhead font-semibold text-link">{t("+ 2 min")}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => {
            hapticTap();
            track("guided_session_pocket", { voice });
            setPocket(true);
          }}
          accessibilityRole="button"
          accessibilityHint={t("Écran noir qui ignore les touchers ; appui long pour revenir.")}
          className="min-h-11 flex-row items-center gap-2 rounded-full bg-highlight px-4"
        >
          <MaterialCommunityIcons name="cellphone-lock" size={20} color={colors.primary} />
          <Text className="text-subhead font-semibold text-link">{t("Poche")}</Text>
        </TouchableOpacity>
      </View>

      <View className="flex-row items-center gap-3 px-5 pb-2 pt-2">
        <TouchableOpacity
          onPress={() => go(-1)}
          disabled={index === 0}
          accessibilityRole="button"
          accessibilityLabel={t("Étape précédente")}
          className="h-14 w-14 items-center justify-center rounded-full border border-border bg-surface"
        >
          <MaterialCommunityIcons name="skip-previous" size={24} color={index === 0 ? colors.border : colors.text} />
        </TouchableOpacity>
        <View className="flex-1">
          <PrimaryButton label={running ? t("Pause") : t("Reprendre")} onPress={togglePause} />
        </View>
        <TouchableOpacity
          onPress={() => go(1)}
          accessibilityRole="button"
          accessibilityLabel={index === steps.length - 1 ? t("Terminer la séance") : t("Étape suivante")}
          className="h-14 w-14 items-center justify-center rounded-full border border-border bg-surface"
        >
          <MaterialCommunityIcons name="skip-next" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      {pocket ? (
        <Pressable
          onLongPress={() => {
            hapticSuccess();
            setPocket(false);
          }}
          delayLongPress={800}
          accessibilityRole="button"
          accessibilityLabel={t("Mode poche. Appui long pour revenir à la séance.")}
          className="absolute inset-0 items-center justify-center gap-3 bg-night"
        >
          <Text className="font-display text-title2 text-on-night-muted">{clock(remaining)}</Text>
          <Text className="text-footnote text-on-night-muted">{t("Appui long pour revenir")}</Text>
        </Pressable>
      ) : null}
    </SafeAreaView>
  );
}
