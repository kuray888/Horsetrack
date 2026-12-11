import type { GuidedStep } from "@/coach/guided";

/**
 * Déroulé d'une séance guidée, hors de l'écran (coach/guidedRunner.ts) : la
 * séance continue quand on quitte l'écran, et la barre « séance en cours »
 * (ActiveSessionBar) y ramène. Le temps se recalcule depuis l'heure de fin de
 * l'étape : une pause de l'app ne le fausse pas. Pur, testé.
 */
export type GuidedRun = {
  ids: string;
  steps: readonly GuidedStep[];
  horseId: string | null;
  horseName: string;
  sessionId: string | null;
  index: number;
  running: boolean;
  /** Heure de fin de l'étape (ms), quand elle tourne. */
  endsAt: number;
  /** Secondes restantes, figées pendant la pause. */
  pausedLeft: number;
  /** Durée de l'étape, « + 2 min » compris. */
  total: number;
  voice: boolean;
  done: boolean;
  /** Temps du titre déjà annoncés (indices de `segments`). */
  announced: readonly number[];
  warned: boolean;
};

export function remainingSeconds(run: Pick<GuidedRun, "running" | "endsAt" | "pausedLeft">, now: number): number {
  return run.running ? Math.max(0, Math.round((run.endsAt - now) / 1000)) : Math.max(0, run.pausedLeft);
}

/** L'étape `i` qui commence maintenant. */
export function enterStep(run: GuidedRun, i: number, now: number): GuidedRun {
  const step = run.steps[i];
  if (!step) return run;
  return { ...run, index: i, running: true, endsAt: now + step.seconds * 1000, pausedLeft: step.seconds, total: step.seconds, announced: [], warned: false };
}

export function pauseOrResume(run: GuidedRun, now: number): GuidedRun {
  if (run.running) return { ...run, running: false, pausedLeft: remainingSeconds(run, now) };
  return { ...run, running: true, endsAt: now + run.pausedLeft * 1000 };
}

export function extendStep(run: GuidedRun, seconds: number): GuidedRun {
  return { ...run, endsAt: run.endsAt + seconds * 1000, pausedLeft: run.pausedLeft + seconds, total: run.total + seconds, warned: false };
}

export type TickEvent =
  | { kind: "segment"; index: number }
  | { kind: "warn" }
  | { kind: "next" }
  | { kind: "finish" };

/**
 * Ce qui arrive à cet instant : un changement de temps à annoncer (« 8 min
 * pas + 7 min trot »), « encore une minute », l'étape suivante ou la fin.
 */
export function tick(run: GuidedRun, now: number): { run: GuidedRun; events: TickEvent[] } {
  if (!run.running || run.done) return { run, events: [] };
  const step = run.steps[run.index];
  if (!step) return { run, events: [] };
  const left = remainingSeconds(run, now);
  const elapsed = run.total - left;
  const events: TickEvent[] = [];
  const announced = [...run.announced];
  let boundary = 0;
  step.segments.forEach((seg, i) => {
    boundary += seg.seconds;
    if (step.segments[i + 1] && elapsed >= boundary && !announced.includes(i)) {
      announced.push(i);
      events.push({ kind: "segment", index: i + 1 });
    }
  });
  let warned = run.warned;
  if (left <= 60 && left > 0 && !warned && run.total > 120) {
    warned = true;
    events.push({ kind: "warn" });
  }
  let next: GuidedRun = { ...run, announced, warned };
  if (left === 0) {
    // Étapes enchaînées depuis l'heure de fin de la précédente, pas depuis
    // maintenant : au retour de l'arrière-plan, la séance rattrape le temps
    // passé (plusieurs étapes d'un coup si besoin) au lieu de le perdre.
    let changed = false;
    while (next.running && !next.done && next.endsAt <= now) {
      if (next.index < next.steps.length - 1) {
        const from = next.endsAt;
        next = enterStep(next, next.index + 1, from);
        changed = true;
      } else {
        next = { ...next, running: false, done: true, pausedLeft: 0 };
        events.push({ kind: "finish" });
      }
    }
    if (changed && !next.done) events.push({ kind: "next" });
  }
  return { run: next, events };
}

/** Les changements d'étape à venir (heure, étape), pour prévenir quand
 * l'app est en arrière-plan sans la voix. Rien en pause ni après la fin. */
export function upcomingBoundaries(run: GuidedRun, now: number): { at: number; index: number }[] {
  if (!run.running || run.done) return [];
  const out: { at: number; index: number }[] = [];
  let at = run.endsAt;
  for (let i = run.index + 1; i <= run.steps.length; i++) {
    if (at > now) out.push({ at, index: i });
    at += (run.steps[i]?.seconds ?? 0) * 1000;
  }
  return out;
}
