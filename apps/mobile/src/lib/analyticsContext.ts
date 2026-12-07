/**
 * Contexte ajouté à chaque événement analytics (cf. lib/analytics.ts).
 * Logique pure, testée.
 *
 * - `build_channel` : d'où vient l'événement (production, preview,
 *   simulateur, développement). Permet d'écarter dans PostHog les builds
 *   internes, qui faussaient les tunnels (ex. `create_abandoned` du 4 au
 *   6/12, qui venaient de builds de test et non du public).
 */

export type BuildChannel = "production" | "preview" | "simulator" | "development" | "unknown";

const KNOWN_CHANNELS: readonly BuildChannel[] = ["production", "preview", "simulator", "development"];

/** Canal du build : `EXPO_PUBLIC_BUILD_CHANNEL` (fixé par profil dans
 * eas.json), sauf en développement (Metro) où c'est toujours
 * `development`. Un profil absent ou inconnu n'est jamais pris pour la
 * production. */
export function resolveBuildChannel(raw: string | undefined, isDev: boolean): BuildChannel {
  if (isDev) return "development";
  return (KNOWN_CHANNELS as readonly string[]).includes(raw ?? "") ? (raw as BuildChannel) : "unknown";
}
