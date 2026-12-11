import { AccessibilityInfo } from "react-native";
import { LANG, LOCALE } from "@/i18n";

/**
 * Voix de la séance guidée (1.4.0, VOICE_GUIDE_ENABLED) : lit les étapes à
 * voix haute, pour monter le téléphone dans la poche. Écran verrouillé, la
 * séance continue tant que la voix est allumée : un silence joué en boucle
 * garde l'audio actif (mode audio en arrière-plan, `holdAudioInBackground`),
 * le minuteur avance et chaque étape est annoncée. expo-speech est un
 * module natif : sur un binaire qui ne l'a pas encore (ancien build), le
 * chargement échoue et la séance reste guidée à l'écran, sans planter.
 * Jamais de double lecture avec VoiceOver.
 */
type Speech = { speak: (text: string, options?: { language?: string; rate?: number }) => void; stop: () => Promise<void> | void };

let mod: Speech | null | undefined;
let audioReady = false;

/** Session audio de la voix : elle parle même téléphone en mode silencieux
 * (les cavaliers le sont souvent) et baisse la musique au lieu de la couper.
 * expo-audio est un module natif : absent d'un ancien build, la voix suit le
 * réglage par défaut (muette en mode silencieux). */
function prepareAudio() {
  if (audioReady) return;
  audioReady = true;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const audio = require("expo-audio") as { setAudioModeAsync: (m: { playsInSilentMode: boolean; interruptionMode: "duckOthers" }) => Promise<void> };
    void audio.setAudioModeAsync({ playsInSilentMode: true, interruptionMode: "duckOthers" }).catch(() => {});
  } catch {
    // Ancien build sans expo-audio : rien à faire.
  }
}
type KeepAlive = { loop: boolean; play: () => void; pause: () => void; remove: () => void };
let keepAlive: KeepAlive | null = null;

/** Pendant une séance guidée à l'écoute : garde l'audio actif écran
 * verrouillé (silence en boucle + lecture en arrière-plan), pour que le
 * minuteur et la voix continuent. Coupé dès la pause, la fin ou la voix
 * éteinte. Ancien build sans expo-audio : sans effet. */
export function holdAudioInBackground(on: boolean): void {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const audio = require("expo-audio") as {
      setAudioModeAsync: (m: { playsInSilentMode: boolean; interruptionMode: "duckOthers"; shouldPlayInBackground: boolean }) => Promise<void>;
      createAudioPlayer: (source: number) => KeepAlive;
    };
    if (on) {
      if (keepAlive) return;
      void audio.setAudioModeAsync({ playsInSilentMode: true, interruptionMode: "duckOthers", shouldPlayInBackground: true }).catch(() => {});
      keepAlive = audio.createAudioPlayer(require("../../assets/audio/silence.wav") as number);
      keepAlive.loop = true;
      keepAlive.play();
    } else {
      if (!keepAlive) return;
      keepAlive.pause();
      keepAlive.remove();
      keepAlive = null;
      void audio.setAudioModeAsync({ playsInSilentMode: true, interruptionMode: "duckOthers", shouldPlayInBackground: false }).catch(() => {});
    }
  } catch {
    keepAlive = null;
  }
}

let screenReader = false;

AccessibilityInfo.isScreenReaderEnabled()
  .then((v) => {
    screenReader = v;
  })
  .catch(() => {});
AccessibilityInfo.addEventListener("screenReaderChanged", (v) => {
  screenReader = v;
});

function speech(): Speech | null {
  if (mod !== undefined) return mod;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mod = require("expo-speech") as Speech;
  } catch {
    mod = null;
  }
  return mod;
}

export function voiceAvailable(): boolean {
  return speech() !== null;
}

/** Lit `text`. Coupe d'abord ce qui était en train d'être lu : expo-speech
 * met les phrases en file, et passer à l'exercice suivant laissait la consigne
 * d'avant se lire jusqu'au bout. */
export function speak(text: string): void {
  if (screenReader) return;
  prepareAudio();
  try {
    const s = speech();
    if (!s) return;
    void s.stop();
    s.speak(text, { language: LANG === "en" ? "en-US" : LOCALE, rate: 0.95 });
  } catch {
    // Module présent mais indisponible : la séance continue à l'écran.
  }
}

export function stopSpeaking(): void {
  try {
    void speech()?.stop();
  } catch {
    // idem
  }
}
