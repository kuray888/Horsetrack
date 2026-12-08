import { AccessibilityInfo } from "react-native";
import { LANG } from "@/i18n";

/**
 * Voix de la séance guidée (1.4.0, VOICE_GUIDE_ENABLED) : lit les étapes à
 * voix haute, pour monter le téléphone dans la poche (écran allumé, mode
 * poche contre les touchers : le minuteur s'arrête si l'écran se verrouille). expo-speech est un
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

export function speak(text: string): void {
  if (screenReader) return;
  prepareAudio();
  try {
    speech()?.speak(text, { language: LANG === "fr" ? "fr-FR" : "en-US", rate: 0.95 });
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
