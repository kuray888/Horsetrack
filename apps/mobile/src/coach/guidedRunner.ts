import { useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { introSpeech, segmentSpeech, stepSpeech, type GuidedStep } from "@/coach/guided";
import { enterStep, extendStep, pauseOrResume, remainingSeconds, tick, upcomingBoundaries, type GuidedRun } from "@/coach/guidedRunnerLogic";
import { cancelGuidedStepNotifications, scheduleGuidedStepNotifications } from "@/lib/notifications";
import { holdAudioInBackground, speak, stopSpeaking } from "@/lib/voice";
import { endGuidedActivity, startGuidedActivity, updateGuidedActivity } from "@/lib/guidedActivity";
import { hapticSuccess, hapticTap } from "@/lib/haptics";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";

/**
 * La séance guidée en cours, gardée hors de React (comme l'enregistreur de la
 * séance en direct, rides/recorder.ts) : on peut quitter l'écran sans
 * l'arrêter, la barre « séance en cours » (ActiveSessionBar) y ramène. Un
 * minuteur par demi-seconde tant qu'elle tourne : voix, vibrations, étape
 * suivante, Live Activity. Logique pure : guidedRunnerLogic.ts.
 */
let run: GuidedRun | null = null;
// Démarrage de l'app : la séance d'avant (en mémoire) n'existe plus ; sa Live
// Activity et ses notifications d'étape, restées d'un plantage ou d'une
// fermeture, s'en vont.
endGuidedActivity();
void cancelGuidedStepNotifications();

/** Au plus autant de notifications d'étape : une séance en a rarement plus. */
const MAX_STEP_NOTIFICATIONS = 12;

// Arrière-plan sans la voix : le minuteur de l'app s'arrête. Une notification
// annonce chaque étape ; au retour, la séance rattrape le temps passé.
AppState.addEventListener("change", (state) => {
  if (state === "active") {
    void cancelGuidedStepNotifications();
    onTick();
    if (run && !run.done) updateGuidedActivity(activityState(run));
    return;
  }
  if (state !== "background" || !run || !run.running || run.done || run.voice) return;
  const r = run;
  const items = upcomingBoundaries(r, Date.now())
    .slice(0, MAX_STEP_NOTIFICATIONS)
    .map((b) => {
      const step = r.steps[b.index];
      return step
        ? { at: new Date(b.at), title: t("Étape {n} sur {total}", { n: b.index + 1, total: r.steps.length }), body: step.title }
        : { at: new Date(b.at), title: t("Séance terminée"), body: t("Bravo à vous deux. Un petit pas de plus pour sa semaine.") };
    });
  void scheduleGuidedStepNotifications(items);
});
let timer: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function getGuidedRun(): GuidedRun | null {
  return run;
}

export function useGuidedRun(): GuidedRun | null {
  return useSyncExternalStore(subscribe, getGuidedRun, getGuidedRun);
}

function activityState(r: GuidedRun) {
  const step = r.steps[r.index];
  return {
    title: step?.title ?? "",
    step: r.index + 1,
    total: r.steps.length,
    endsAt: r.endsAt,
    paused: !r.running,
    remaining: remainingSeconds(r, Date.now()),
    next: r.steps[r.index + 1]?.title ?? null,
  };
}

/** Écrit le nouvel état et ce qui en découle : minuteur, audio, Live Activity. */
function set(next: GuidedRun | null, activity: "start" | "update" | "none" = "update") {
  run = next;
  if (run && run.running && !run.done) {
    timer ??= setInterval(onTick, 500);
  } else if (timer) {
    clearInterval(timer);
    timer = null;
  }
  holdAudioInBackground(!!run && run.voice && run.running && !run.done);
  if (!run || run.done) endGuidedActivity();
  else if (activity === "start") startGuidedActivity(run.horseName, activityState(run));
  else if (activity === "update") updateGuidedActivity(activityState(run));
  emit();
}

function onTick() {
  if (!run) return;
  const { run: next, events } = tick(run, Date.now());
  // Rien à annoncer : l'écran a sa propre horloge pour le compte à rebours.
  if (events.length === 0) return;
  const step = next.steps[next.index];
  for (const e of events) {
    if (e.kind === "segment") {
      hapticTap();
      const seg = run.steps[run.index]?.segments[e.index];
      if (next.voice && seg) speak(segmentSpeech(seg));
    } else if (e.kind === "warn") {
      if (next.voice) speak(t("Encore une minute."));
    } else if (e.kind === "next") {
      hapticSuccess();
      if (next.voice && step) speak(stepSpeech(step, next.index, next.steps.length));
    } else if (e.kind === "finish") {
      hapticSuccess();
      if (next.voice) speak(t("Séance terminée. Bravo à vous deux."));
      track("guided_session_finished", { steps: next.steps.length });
    }
  }
  set(next, events.some((e) => e.kind === "next") ? "update" : "none");
}

export function startGuidedRun(input: { ids: string; steps: readonly GuidedStep[]; horseId: string | null; horseName: string; sessionId: string | null; voice: boolean }) {
  stopSpeaking();
  const base: GuidedRun = { ...input, index: 0, running: false, endsAt: 0, pausedLeft: 0, total: 0, done: false, announced: [], warned: false };
  const next = enterStep(base, 0, Date.now());
  set(next, "start");
  const first = next.steps[0];
  if (next.voice && first) speak(`${introSpeech(next.steps)} ${stepSpeech(first, 0, next.steps.length)}`);
}

export function goToGuidedStep(i: number) {
  if (!run || run.done) return;
  const next = enterStep(run, i, Date.now());
  set(next);
  const step = next.steps[i];
  if (next.voice && step) speak(stepSpeech(step, i, next.steps.length));
}

export function toggleGuidedPause() {
  if (!run || run.done) return;
  // En pause, Gin se tait.
  if (run.running) stopSpeaking();
  set(pauseOrResume(run, Date.now()));
}

export function extendGuidedStep(seconds: number) {
  if (!run || run.done) return;
  set(extendStep(run, seconds));
}

export function setGuidedVoice(voice: boolean) {
  if (!run) return;
  if (!voice) stopSpeaking();
  set({ ...run, voice }, "none");
}

/** « Terminer la séance » avant la fin de la dernière étape. */
export function finishGuidedRun() {
  if (!run || run.done) return;
  if (run.voice) speak(t("Séance terminée. Bravo à vous deux."));
  track("guided_session_finished", { steps: run.steps.length });
  set({ ...run, running: false, done: true, pausedLeft: 0 });
}

/** Séance fermée (bilan vu, ou abandonnée) : plus de barre ni de Live Activity. */
export function clearGuidedRun() {
  stopSpeaking();
  set(null);
}
