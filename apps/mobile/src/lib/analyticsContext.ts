/**
 * Contexte ajouté à chaque événement analytics (cf. lib/analytics.ts).
 * Logique pure, testée.
 *
 * - `build_channel` : d'où vient l'événement (production, preview,
 *   simulateur, développement). Permet d'écarter dans PostHog les builds
 *   internes, qui faussaient les tunnels (ex. `create_abandoned` du 4 au
 *   6/12, qui venaient de builds de test et non du public).
 * - `$session_id` : regroupe les événements d'une même session d'usage.
 *   PostHog l'exige en UUIDv7, daté au plus tard du premier événement, et
 *   ignore une session de plus de 24 h.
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

/** UUID version 7 (RFC 9562) : 48 bits d'horodatage en ms, puis de l'aléa
 * (au moins 10 octets fournis par l'appelant). */
export function uuidv7(nowMs: number, random: Uint8Array): string {
  const b = new Uint8Array(16);
  let ts = Math.max(0, Math.floor(nowMs));
  for (let i = 5; i >= 0; i--) {
    b[i] = ts % 256;
    ts = Math.floor(ts / 256);
  }
  for (let i = 0; i < 10; i++) b[6 + i] = random[i] ?? 0;
  b[6] = 0x70 | (b[6] & 0x0f); // version 7
  b[8] = 0x80 | (b[8] & 0x3f); // variante RFC 4122
  const hex = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** 30 min sans événement (app en arrière-plan) : nouvelle session, comme
 * PostHog le fait sur le web. */
export const SESSION_IDLE_MS = 30 * 60 * 1000;
/** Au-delà de 24 h, PostHog écarte la session : on en commence une autre. */
export const SESSION_MAX_MS = 24 * 60 * 60 * 1000 - 60 * 1000;

export type AnalyticsSession = { id: string; startedAt: number; lastActiveAt: number };

/** Session à laquelle rattacher un événement daté de `now`. */
export function nextAnalyticsSession(
  current: AnalyticsSession | null,
  now: number,
  newId: (now: number) => string
): AnalyticsSession {
  const expired =
    !current ||
    now < current.startedAt || // horloge qui recule : l'identifiant serait daté après l'événement
    now - current.lastActiveAt > SESSION_IDLE_MS ||
    now - current.startedAt > SESSION_MAX_MS;
  if (expired) return { id: newId(now), startedAt: now, lastActiveAt: now };
  return { ...current, lastActiveAt: Math.max(current.lastActiveAt, now) };
}
