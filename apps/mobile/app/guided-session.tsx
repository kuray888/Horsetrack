import { useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, Pressable, TouchableOpacity, View } from "react-native";
import { ArenaFigure } from "@/components/ArenaFigure";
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
import { guidedSteps, stepSpeech } from "@/coach/guided";
import { useSessions } from "@/sessions/store";
import { celebrateSave } from "@/today/saveRewardStore";
import { holdAudioInBackground, speak, stopSpeaking, voiceAvailable } from "@/lib/voice";
import { endGuidedActivity, startGuidedActivity, updateGuidedActivity } from "@/lib/guidedActivity";
import { useHorses } from "@/horses/store";
import { VOICE_GUIDE_ENABLED } from "@/lib/features";
import { hapticSelection, hapticSuccess, hapticTap } from "@/lib/haptics";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";

const PHASE_LABEL = () => ({ ECHAUFFEMENT: t("Échauffement"), CORPS_DE_SEANCE: t("Corps de séance"), RETOUR_AU_CALME: t("Retour au calme") });

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, s % 60)).padStart(2, "0")}`;

/**
 * Séance guidée (coach de la semaine, 1.4.0) : les exercices de la séance,
 * une étape à la fois, avec son minuteur ; l'écran reste allumé. À l'écoute
 * (VOICE_GUIDE_ENABLED) : chaque étape est lue à voix haute, puis « encore
 * une minute » et le passage à la suivante — le téléphone peut rester dans
 * la poche tant que l'écran est allumé. Le minuteur se recalcule depuis
 * l'heure de fin : une pause de l'app ne le fausse pas.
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
  const canSpeak = VOICE_GUIDE_ENABLED && voiceAvailable();

  const [index, setIndex] = useState(0);
  const [voice, setVoice] = useState(canSpeak);
  const [running, setRunning] = useState(true);
  const [remaining, setRemaining] = useState(steps[0]?.seconds ?? 0);
  const [done, setDone] = useState(false);
  // Mode poche : écran noir qui ignore les touchers (téléphone dans la
  // poche), déverrouillé par un appui long. Minuteur et voix continuent.
  const [pocket, setPocket] = useState(false);
  const endsAt = useRef<number | null>(null);
  const warned = useRef(false);
  const step = steps[index];

  function finish() {
    setDone(true);
    setRunning(false);
    if (voice) speak(t("Séance terminée. Bravo à vous deux."));
    track("guided_session_finished", { steps: steps.length });
  }

  /** Passe à l'étape `i` : minuteur remis, étape annoncée. */
  function goTo(i: number, withVoice = voice) {
    const next = steps[i];
    if (!next) return;
    warned.current = false;
    endsAt.current = Date.now() + next.seconds * 1000;
    setIndex(i);
    setRemaining(next.seconds);
    setRunning(true);
    if (withVoice) speak(stepSpeech(next, i, steps.length));
  }

  useEffect(() => {
    track("guided_session_started", { steps: steps.length, voice: canSpeak, from_session: !!session });
    // Première étape : son minuteur part maintenant, et elle est annoncée.
    if (steps[0]) {
      endsAt.current = Date.now() + steps[0].seconds * 1000;
      if (canSpeak) speak(stepSpeech(steps[0], 0, steps.length));
    }
    return () => stopSpeaking();
    // Une fois à l'ouverture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Live Activity (iOS 16.2+) : l'exercice et son compte à rebours sur
  // l'écran verrouillé et dans la Dynamic Island, mis à jour à chaque étape,
  // pause ou reprise, arrêtée à la fin.
  const { horses } = useHorses();
  const horseName = horses.find((h) => h.id === session?.horseId)?.name ?? "";
  const activityStarted = useRef(false);
  useEffect(() => {
    if (!step) return;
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
  }, [index, running, done]);
  useEffect(() => () => endGuidedActivity(), []);

  // Écran verrouillé : avec la voix, la séance continue (audio gardé actif).
  useEffect(() => {
    holdAudioInBackground(voice && running && !done);
    return () => holdAudioInBackground(false);
  }, [voice, running, done]);

  useEffect(() => {
    if (!running || done || !step) return;
    const tick = setInterval(() => {
      const left = Math.max(0, Math.round(((endsAt.current ?? Date.now()) - Date.now()) / 1000));
      setRemaining(left);
      if (left === 60 && !warned.current && step.seconds > 120) {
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
  }, [running, done, index, voice]);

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

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <View className="flex-row items-center gap-3 px-5 pt-2">
        <BackButton />
        <Text className="flex-1 text-footnote font-semibold text-muted">
          {t("Étape {n} sur {total}", { n: index + 1, total: steps.length })} · {PHASE_LABEL()[step.phase]}
        </Text>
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

      <ScrollView className="flex-1" contentContainerClassName="flex-grow justify-center gap-6 px-6 py-4">
        {step.figure ? <ArenaFigure key={step.id} figure={step.figure} /> : null}
        <View className="gap-3">
          <Text className="font-display text-title2 text-text" accessibilityRole="header">
            {step.title}
          </Text>
          <Text className="text-body leading-6 text-muted">{step.description}</Text>
        </View>
        <View className="items-center gap-3" accessible accessibilityLabel={t("Temps restant : {time}", { time: clock(remaining) })} accessibilityLiveRegion="polite">
          <Text className="font-display text-3xl text-text">{clock(remaining)}</Text>
          <View className="h-2 w-full overflow-hidden rounded-full bg-highlight">
            <ProgressFill current={step.seconds - remaining} target={step.seconds} color={colors.primary} />
          </View>
        </View>
      </ScrollView>

      <TouchableOpacity
        onPress={() => {
          hapticTap();
          track("guided_session_pocket", { voice });
          setPocket(true);
        }}
        accessibilityRole="button"
        accessibilityHint={t("Écran noir qui ignore les touchers ; appui long pour revenir.")}
        className="mx-5 mb-3 min-h-11 flex-row items-center justify-center gap-2"
      >
        <MaterialCommunityIcons name="cellphone-lock" size={20} color={colors.primary} />
        <Text className="text-subhead font-semibold text-link">{t("Téléphone dans la poche")}</Text>
      </TouchableOpacity>

      <View className="flex-row items-center gap-3 px-5 pb-2">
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
