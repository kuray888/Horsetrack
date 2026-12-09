/**
 * Live Activity de la séance guidée (1.4.0) : l'exercice en cours et son
 * compte à rebours sur l'écran verrouillé et dans la Dynamic Island
 * (modules/guided-activity, iOS 16.2+). Module natif vérifié sans erreur :
 * absent d'un ancien build ou sur Android, tout est sans effet.
 */
type Native = {
  isAvailable: () => boolean;
  start: (horseName: string, title: string, step: number, total: number, endsAtMs: number) => Promise<void>;
  update: (title: string, step: number, total: number, endsAtMs: number, paused: boolean, remaining: number) => Promise<void>;
  end: () => Promise<void>;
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

export type GuidedActivityState = { title: string; step: number; total: number; endsAt: number; paused: boolean; remaining: number };

export function startGuidedActivity(horseName: string, s: GuidedActivityState): void {
  const m = mod();
  if (!m || !m.isAvailable()) return;
  void m.start(horseName, s.title, s.step, s.total, s.endsAt).catch(() => {});
}

export function updateGuidedActivity(s: GuidedActivityState): void {
  const m = mod();
  if (!m) return;
  void m.update(s.title, s.step, s.total, s.endsAt, s.paused, s.remaining).catch(() => {});
}

export function endGuidedActivity(): void {
  const m = mod();
  if (!m) return;
  void m.end().catch(() => {});
}
