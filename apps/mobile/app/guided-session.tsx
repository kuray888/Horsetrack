import { useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, Pressable, TouchableOpacity, View } from "react-native";
import { CoachMascot } from "@/components/CoachMascot";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useKeepAwake } from "expo-keep-awake";
import { Text } from "@/components/AppText";
import { BackButton } from "@/components/BackButton";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { PrimaryButton } from "@/components/onboarding";
import { ProgressFill } from "@/components/motion";
import { useThemeColors } from "@/theme/ThemeProvider";
import { guidedSteps, introSpeech, segmentSpeech, sessionOverview, stepSpeech } from "@/coach/guided";
import { GuidedStepList, PHASE_LABEL, StepDetail, stepDuration } from "@/coach/components/GuidedStepList";
import { useSessions } from "@/sessions/store";
import { celebrateSave } from "@/today/saveRewardStore";
import { holdAudioInBackground, speak, stopSpeaking, voiceAvailable } from "@/lib/voice";
import { endGuidedActivity, startGuidedActivity, updateGuidedActivity } from "@/lib/guidedActivity";
import { useHorses } from "@/horses/store";
import { VOICE_GUIDE_ENABLED } from "@/lib/features";
import { hapticSelection, hapticSuccess, hapticTap } from "@/lib/haptics";
import { animateNextLayout } from "@/lib/motion";
import { track } from "@/lib/analytics";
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
  const params = useLocalSearchParams<{ ids?: string; sessionId?: string }>();
  const { sessions, toggleCompleted } = useSessions();
  const session = sessions.find((s) => s.id === params.sessionId) ?? null;
  const steps = useMemo(() => guidedSteps((params.ids ?? "").split(",").filter(Boolean)), [params.ids]);
  const overview = useMemo(() => sessionOverview(steps), [steps]);
  const canSpeak = VOICE_GUIDE_ENABLED && voiceAvailable();

  const [started, setStarted] = useState(false);
  const [showList, setShowList] = useState(false);
  const [index, setIndex] = useState(0);
  const [voice, setVoice] = useState(canSpeak);
  const [running, setRunning] = useState(true);
  const [remaining, setRemaining] = useState(steps[0]?.seconds ?? 0);
  const [total, setTotal] = useState(steps[0]?.seconds ?? 0);
  const [done, setDone] = useState(false);
  // Mode poche : écran noir qui ignore les touchers (téléphone dans la
  // poche), déverrouillé par un appui long. Minuteur et voix continuent.
  const [pocket, setPocket] = useState(false);
  const endsAt = useRef<number | null>(null);
  const warned = useRef(false);
  /** Temps du titre déjà annoncés (indices de `segments`). */
  const announced = useRef<Set<number>>(new Set());
  const totalRef = useRef(steps[0]?.seconds ?? 0);
  const step = steps[index];

  function finish() {
    setDone(true);
    setRunning(false);
    if (voice) speak(t("Séance terminée. Bravo à vous deux."));
    track("guided_session_finished", { steps: steps.length });
  }

  /** Passe à l'étape `i` : minuteur remis, étape annoncée. */
  function goTo(i: number, withVoice = voice, intro = false) {
    const next = steps[i];
    if (!next) return;
    warned.current = false;
    announced.current = new Set();
    endsAt.current = Date.now() + next.seconds * 1000;
    totalRef.current = next.seconds;
    setIndex(i);
    setRemaining(next.seconds);
    setTotal(next.seconds);
    setRunning(true);
    if (withVoice) speak(`${intro ? `${introSpeech(steps)} ` : ""}${stepSpeech(next, i, steps.length)}`);
  }

  function start() {
    hapticSuccess();
    animateNextLayout();
    setStarted(true);
    track("guided_session_started", { steps: steps.length, voice, from_session: !!session, minutes: overview.minutes });
    goTo(0, voice, true);
  }

  useEffect(() => () => stopSpeaking(), []);

  // Live Activity (iOS 16.2+) : l'exercice et son compte à rebours sur
  // l'écran verrouillé et dans la Dynamic Island, mis à jour à chaque étape,
  // pause ou reprise, arrêtée à la fin.
  const { horses } = useHorses();
  const horseName = horses.find((h) => h.id === session?.horseId)?.name ?? "";
  const activityStarted = useRef(false);
  useEffect(() => {
    if (!step || !started) return;
    if (done) {
      endGuidedActivity();
      activityStarted.current = false;
      return;
    }
    const state = {
      title: step.title,
      step: index + 1,
      total: steps.length,
      endsAt: endsAt.current ?? Date.now() + remaining * 1000,
      paused: !running,
      remaining,
    };
    if (activityStarted.current) updateGuidedActivity(state);
    else {
      startGuidedActivity(horseName, state);
      activityStarted.current = true;
    }
    // Seulement aux changements d'étape, de pause et à la fin.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, running, done, started]);
  useEffect(() => () => endGuidedActivity(), []);

  // Écran verrouillé : avec la voix, la séance continue (audio gardé actif).
  useEffect(() => {
    holdAudioInBackground(voice && started && running && !done);
    return () => holdAudioInBackground(false);
  }, [voice, started, running, done]);

  useEffect(() => {
    if (!started || !running || done || !step) return;
    const tick = setInterval(() => {
      const left = Math.max(0, Math.round(((endsAt.current ?? Date.now()) - Date.now()) / 1000));
      setRemaining(left);
      const elapsed = totalRef.current - left;
      // Un exercice en deux temps : « Maintenant : trot, 7 minutes. »
      let boundary = 0;
      step.segments.forEach((seg, i) => {
        boundary += seg.seconds;
        const nextSeg = step.segments[i + 1];
        if (nextSeg && elapsed >= boundary && !announced.current.has(i)) {
          announced.current.add(i);
          hapticTap();
          if (voice) speak(segmentSpeech(nextSeg));
        }
      });
      if (left === 60 && !warned.current && totalRef.current > 120) {
        warned.current = true;
        if (voice) speak(t("Encore une minute."));
      }
      if (left === 0) {
        hapticSuccess();
        if (index < steps.length - 1) goTo(index + 1);
        else finish();
      }
    }, 500);
    return () => clearInterval(tick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, running, done, index, voice]);

  function togglePause() {
    hapticTap();
    if (running) {
      setRunning(false);
    } else {
      endsAt.current = Date.now() + remaining * 1000;
      setRunning(true);
    }
  }

  function go(delta: number) {
    const next = index + delta;
    if (next < 0) return;
    hapticSelection();
    if (next >= steps.length) finish();
    else goTo(next);
  }

  /** « + 2 min » : l'exercice dure plus que prévu. */
  function extend() {
    hapticSelection();
    track("guided_session_extended", { estimated: step.estimated });
    // En pause, le minuteur repart de `remaining` à la reprise ; sinon on repousse l'heure de fin.
    if (running) endsAt.current = (endsAt.current ?? Date.now()) + EXTEND_SECONDS * 1000;
    totalRef.current += EXTEND_SECONDS;
    warned.current = false;
    setTotal(totalRef.current);
    setRemaining((r) => r + EXTEND_SECONDS);
  }

  function markDone() {
    if (session && !session.completed) {
      toggleCompleted(session.id);
      if (session.horseId) celebrateSave("session", session.horseId);
    }
    hapticSuccess();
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
      <SafeAreaView className="flex-1 items-center justify-center gap-4 bg-background px-6">
        <CoachMascot size={112} mood="happy" talkKey="done" />
        <Text className="text-center font-display text-title2 text-text" accessibilityRole="header">
          {t("Séance terminée")}
        </Text>
        <Text className="text-center text-body text-muted">{t("Bravo à vous deux. Un petit pas de plus pour sa semaine.")}</Text>
        <View className="w-full gap-2">
          <PrimaryButton label={session && !session.completed ? t("C'est fait") : t("Fermer")} onPress={markDone} />
        </View>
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
          <Text className="text-footnote text-muted">{t("Un repère préparé par l'app : ton enseignant et ton vétérinaire ont le dernier mot.")}</Text>
        </ScrollView>
        <View className="gap-3 px-5 pb-2 pt-3">
          {canSpeak ? (
            <TouchableOpacity
              onPress={() => {
                hapticSelection();
                setVoice((v) => !v);
              }}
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

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <View className="flex-row items-center gap-3 px-5 pt-2">
        <BackButton />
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
            onPress={() => {
              hapticSelection();
              if (voice) stopSpeaking();
              else speak(stepSpeech(step, index, steps.length));
              setVoice((v) => !v);
            }}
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
              goTo(i);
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

      <View className="items-center gap-2 px-6 pb-2" accessible accessibilityLabel={t("Temps restant : {time}", { time: clock(remaining) })} accessibilityLiveRegion="polite">
        <Text className="font-display text-3xl text-text">{clock(remaining)}</Text>
        {step.estimated ? <Text className="text-footnote text-muted">{t("Durée estimée : {duration}", { duration: stepDuration(step) })}</Text> : null}
        <View className="h-2 w-full overflow-hidden rounded-full bg-highlight">
          <ProgressFill current={Math.max(0, total - remaining)} target={Math.max(1, total)} color={colors.primary} />
        </View>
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
