/**
 * Live Activity de la séance guidée (1.4.0) : l'exercice en cours et son
 * compte à rebours sur l'écran verrouillé et dans la Dynamic Island
 * (modules/guided-activity, iOS 16.2+). Module natif vérifié sans erreur :
 * absent d'un ancien build ou sur Android, tout est sans effet.
 */
type Native = {
  isAvailable: () => boolean;
  start: (horseName: string, title: string, step: number, total: number, endsAtMs: number, next: string | null) => Promise<void>;
  update: (title: string, step: number, total: number, endsAtMs: number, paused: boolean, remaining: number, next: string | null) => Promise<void>;
  end: () => Promise<void>;
  startRide?: (horseName: string, startedAtMs: number, paused: boolean, elapsed: number, distanceKm: number | null, speedKmh: number | null) => Promise<void>;
  updateRide?: (startedAtMs: number, paused: boolean, elapsed: number, distanceKm: number | null, speedKmh: number | null) => Promise<void>;
  endRide?: () => Promise<void>;
};

let native: Native | null | undefined;

function mod(): Native | null {
  if (native !== undefined) return native;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const core = require("expo-modules-core") as { requireOptionalNativeModule: <T>(name: string) => T | null };
    native = core.requireOptionalNativeModule<Native>("GuidedActivity");
  } catch {
    native = null;
  }
  return native;
}

export type GuidedActivityState = { title: string; step: number; total: number; endsAt: number; paused: boolean; remaining: number; next: string | null };

export function startGuidedActivity(horseName: string, s: GuidedActivityState): void {
  const m = mod();
  if (!m || !m.isAvailable()) return;
  void m.start(horseName, s.title, s.step, s.total, s.endsAt, s.next).catch(() => {});
}

export function updateGuidedActivity(s: GuidedActivityState): void {
  const m = mod();
  if (!m) return;
  void m.update(s.title, s.step, s.total, s.endsAt, s.paused, s.remaining, s.next).catch(() => {});
}

export function endGuidedActivity(): void {
  const m = mod();
  if (!m) return;
  void m.end().catch(() => {});
}

/**
 * Live Activity de la séance en direct (GPS) : chrono, distance et vitesse
 * sur l'écran verrouillé et dans la Dynamic Island, comme les applis de
 * sport. Le chrono avance seul côté iOS ; distance et vitesse sont mises à
 * jour par l'enregistreur (rides/recorder.ts) à chaque sauvegarde du
 * brouillon (10 s) et à chaque pause ou reprise.
 */
export type RideActivityState = {
  /** Début « effectif » : maintenant moins le temps actif (ms). */
  startedAt: number;
  paused: boolean;
  /** Secondes actives. */
  elapsed: number;
  distanceKm: number | null;
  speedKmh: number | null;
};

let rideStarted = false;

export function startRideActivity(horseName: string, s: RideActivityState): void {
  const m = mod();
  if (!m?.startRide || !m.isAvailable()) return;
  rideStarted = true;
  void m.startRide(horseName, s.startedAt, s.paused, s.elapsed, s.distanceKm, s.speedKmh).catch(() => {});
}

export function updateRideActivity(s: RideActivityState): void {
  const m = mod();
  if (!m?.updateRide || !rideStarted) return;
  void m.updateRide(s.startedAt, s.paused, s.elapsed, s.distanceKm, s.speedKmh).catch(() => {});
}

export function endRideActivity(): void {
  const m = mod();
  rideStarted = false;
  if (!m?.endRide) return;
  void m.endRide().catch(() => {});
}
