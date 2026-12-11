import { describe, expect, it } from "vitest";
import { enterStep, extendStep, pauseOrResume, remainingSeconds, tick, upcomingBoundaries, type GuidedRun } from "./guidedRunnerLogic";
import type { GuidedStep } from "./guided";

const step = (id: string, seconds: number, segments: GuidedStep["segments"] = []): GuidedStep =>
  ({ id, title: id, description: "", phase: "CORPS_DE_SEANCE", seconds, estimated: false, segments, equipment: [] }) as unknown as GuidedStep;

const T0 = 1_000_000;
const run = (steps: GuidedStep[]): GuidedRun =>
  enterStep(
    { ids: "", steps, horseId: "h", horseName: "Gin", sessionId: null, index: 0, running: false, endsAt: 0, pausedLeft: 0, total: 0, voice: false, done: false, announced: [], warned: false },
    0,
    T0
  );

describe("séance guidée hors de l'écran", () => {
  it("le temps restant se recalcule depuis l'heure de fin, et se fige en pause", () => {
    let r = run([step("a", 300)]);
    expect(remainingSeconds(r, T0 + 100_000)).toBe(200);
    r = pauseOrResume(r, T0 + 100_000);
    expect(remainingSeconds(r, T0 + 999_000)).toBe(200);
    r = pauseOrResume(r, T0 + 999_000);
    expect(remainingSeconds(r, T0 + 999_000 + 50_000)).toBe(150);
  });

  it("annonce le changement de temps, « encore une minute », puis passe à l'étape suivante", () => {
    let r = run([step("a", 900, [{ seconds: 480, label: "pas" }, { seconds: 420, label: "trot" }]), step("b", 300)]);
    let out = tick(r, T0 + 481_000);
    expect(out.events).toEqual([{ kind: "segment", index: 1 }]);
    r = out.run;
    expect(tick(r, T0 + 482_000).events).toEqual([]);
    out = tick(r, T0 + 841_000);
    expect(out.events).toEqual([{ kind: "warn" }]);
    out = tick(out.run, T0 + 900_000);
    expect(out.events).toEqual([{ kind: "next" }]);
    expect(out.run.index).toBe(1);
    expect(remainingSeconds(out.run, T0 + 900_000)).toBe(300);
  });

  it("la dernière étape finie termine la séance ; « + 2 min » repousse la fin", () => {
    let r = run([step("a", 60)]);
    r = extendStep(r, 120);
    expect(tick(r, T0 + 60_000).events).toEqual([]);
    const out = tick(r, T0 + 180_000);
    expect(out.events.at(-1)).toEqual({ kind: "finish" });
    expect(out.run.done).toBe(true);
    expect(tick(out.run, T0 + 999_000).events).toEqual([]);
  });

  it("en pause, rien n'avance", () => {
    const r = pauseOrResume(run([step("a", 60)]), T0);
    expect(tick(r, T0 + 999_000)).toEqual({ run: r, events: [] });
  });

  it("au retour de l'arrière-plan, la séance rattrape le temps passé (plusieurs étapes d'un coup)", () => {
    const r = run([step("a", 60), step("b", 120), step("c", 300)]);
    const out = tick(r, T0 + 200_000); // a finie à 60 s, b à 180 s : on est dans c depuis 20 s
    expect(out.run.index).toBe(2);
    expect(remainingSeconds(out.run, T0 + 200_000)).toBe(280);
    expect(out.events).toEqual([{ kind: "next" }]);
    const end = tick(r, T0 + 999_000);
    expect(end.run.done).toBe(true);
    expect(end.events.at(-1)).toEqual({ kind: "finish" });
  });

  it("les changements d'étape à venir, pour les notifications (index = étape qui commence)", () => {
    const r = run([step("a", 60), step("b", 120), step("c", 300)]);
    expect(upcomingBoundaries(r, T0 + 10_000)).toEqual([
      { at: T0 + 60_000, index: 1 },
      { at: T0 + 180_000, index: 2 },
      { at: T0 + 480_000, index: 3 },
    ]);
    expect(upcomingBoundaries(pauseOrResume(r, T0), T0)).toEqual([]);
  });
});
