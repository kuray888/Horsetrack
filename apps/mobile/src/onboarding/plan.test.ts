import { describe, expect, it } from "vitest";
import { onboardingPlan } from "./plan";

// Lundi 7 décembre 2026, 10 h.
const NOW = new Date(2026, 11, 7, 10);
const day = (m: number, d: number) => new Date(2026, m, d);

describe("onboardingPlan (« Le mois de … »)", () => {
  it("4 semaines, à partir du lundi de la semaine en cours", () => {
    const plan = onboardingPlan({ workload: "THREE_TO_FOUR", action: null, now: new Date(2026, 11, 10) });
    expect(plan.weeks.map((w) => w.start)).toEqual([day(11, 7), day(11, 14), day(11, 21), day(11, 28)]);
  });

  it("l'objectif « Bouger » vient du rythme choisi", () => {
    const plan = onboardingPlan({ workload: "DAILY", action: null, now: NOW });
    expect(plan.moveTarget).toBe(5);
    expect(plan.targetFromRhythm).toBe(true);
  });

  it("rythme passé ou non demandé : objectif par défaut, dit comme tel", () => {
    const plan = onboardingPlan({ workload: null, action: null, now: NOW });
    expect(plan.moveTarget).toBe(3);
    expect(plan.targetFromRhythm).toBe(false);
  });

  it("la première action tombe dans sa semaine, et seulement elle", () => {
    const plan = onboardingPlan({ workload: null, action: { kind: "care", date: day(11, 16) }, now: NOW });
    expect(plan.weeks.map((w) => w.action?.kind ?? null)).toEqual([null, "care", null, null]);
    expect(plan.laterAction).toBeNull();
  });

  it("première action au-delà des 4 semaines : dite à part, jamais inventée dans une semaine", () => {
    const later = day(12 /* janvier 2027 */, 10);
    const plan = onboardingPlan({ workload: null, action: { kind: "care", date: later }, now: NOW });
    expect(plan.weeks.every((w) => w.action === null)).toBe(true);
    expect(plan.laterAction).toEqual({ kind: "care", date: later });
  });

  it("rosette de bronze atteignable si les 4 lundis sont dans la saison en cours", () => {
    expect(onboardingPlan({ workload: null, action: null, now: NOW }).bronzeReachable).toBe(true);
  });

  it("fin de saison trop proche : pas de promesse de rosette", () => {
    // Lundi 14 décembre : la 4e semaine commence le 4 janvier (saison suivante).
    expect(onboardingPlan({ workload: null, action: null, now: day(11, 14) }).bronzeReachable).toBe(false);
  });
});
