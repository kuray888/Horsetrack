import * as SecureStore from "expo-secure-store";
import { flush, track } from "@/lib/analytics";
import { crashEventProps, type CrashSource } from "@/lib/crashReport";

/**
 * Filet de diagnostic minimal en l'absence de Sentry configuré (cf.
 * app/_layout.tsx : EXPO_PUBLIC_SENTRY_DSN n'a jamais été renseigné dans
 * aucun build jusqu'ici — chaque crash TestFlight jusqu'à présent, y compris
 * celui de fin d'onboarding du 2026-09-11, n'a laissé aucune trace
 * exploitable). Persiste le dernier plantage JS (fatal ou rendu) en local,
 * relu et affiché une fois au lancement suivant (cf. LastCrashNotice) —
 * suffisant pour qu'un testeur puisse au moins nous en communiquer le
 * contenu par capture d'écran, en attendant une vraie clé Sentry.
 */
const KEY = "last_crash_v1";

export type CrashRecord = {
  message: string;
  stack: string | null;
  isFatal: boolean;
  at: string;
  /** Type d'erreur (TypeError…), absent des enregistrements d'avant la 1.4.0. */
  name?: string | null;
  source?: CrashSource;
  /** `app_crashed` déjà envoyé ? Faux pour un plantage fatal : l'app se
   * ferme avant l'envoi, il part au lancement suivant (cf.
   * reportPendingCrash). */
  reported?: boolean;
};

export async function recordCrash(error: unknown, isFatal: boolean, source: CrashSource): Promise<void> {
  try {
    const record: CrashRecord = {
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? (error.stack ?? null) : null,
      isFatal,
      at: new Date().toISOString(),
      name: error instanceof Error ? error.name : null,
      source,
      reported: !isFatal,
    };
    // Non fatal : l'app continue, l'événement part tout de suite.
    if (!isFatal) {
      track("app_crashed", crashEventProps(record, source));
      void flush();
    }
    await SecureStore.setItemAsync(KEY, JSON.stringify(record));
  } catch {
    // Best-effort : ne doit jamais elle-même faire échouer la gestion
    // d'erreur globale qui l'appelle.
  }
}

export async function getLastCrash(): Promise<CrashRecord | null> {
  try {
    const raw = await SecureStore.getItemAsync(KEY);
    return raw ? (JSON.parse(raw) as CrashRecord) : null;
  } catch {
    return null;
  }
}

/** Au lancement : envoie le plantage fatal de la session précédente, une
 * seule fois. L'enregistrement reste pour LastCrashNotice. */
export async function reportPendingCrash(): Promise<void> {
  try {
    const crash = await getLastCrash();
    if (!crash || crash.reported !== false) return;
    track("app_crashed", { ...crashEventProps(crash, crash.source ?? "global"), previous_launch: true });
    await SecureStore.setItemAsync(KEY, JSON.stringify({ ...crash, reported: true }));
  } catch {
    // Best-effort.
  }
}

export async function clearLastCrash(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(KEY);
  } catch {
    // Best-effort.
  }
}

/**
 * À appeler une seule fois, tôt (cf. app/_layout.tsx) — capture les erreurs
 * fatales qui échappent à Sentry.ErrorBoundary (celui-ci n'attrape que les
 * exceptions de RENDU React ; une exception dans un callback, un timer, ou
 * une continuation de promesse asynchrone passe par ce handler global à la
 * place). Rappelle toujours le handler précédent (celui de Sentry si
 * configuré, ou celui par défaut de React Native qui affiche l'écran rouge
 * en dev / relance l'app en release) : ce module ne doit jamais réduire le
 * comportement existant, seulement y ajouter la persistance locale.
 */
export function installGlobalErrorHandler(): void {
  const g = globalThis as unknown as {
    ErrorUtils?: { getGlobalHandler(): (error: unknown, isFatal?: boolean) => void; setGlobalHandler(handler: (error: unknown, isFatal?: boolean) => void): void };
  };
  if (!g.ErrorUtils) return;
  const previousHandler = g.ErrorUtils.getGlobalHandler();
  g.ErrorUtils.setGlobalHandler((error, isFatal) => {
    recordCrash(error, !!isFatal, "global").finally(() => previousHandler(error, isFatal));
  });
}
