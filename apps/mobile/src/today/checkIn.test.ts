import { describe, expect, it } from "vitest";
import { CHECKIN_STATES, checkInReply, todayCheckIn, withCheckIn } from "./checkIn";
import { buildConstraints } from "@/coach/constraints";
import { buildCoachFacts, type CoachContext } from "@/coach/facts";

const now = new Date(2026, 11, 9, 10);

function ctx(patch: Partial<CoachContext> = {}): CoachContext {
  return {
    now,
    lang: "fr",
    horse: {
      birthYear: 2016,
      sex: "GELDING",
      heightCm: 165,
      discipline: "DRESSAGE",
      level: "AMATEUR",
      fitnessLevel: "GOOD",
      workload: null,
      healthConditions: [],
      injuries: [],
      weaknesses: [],
      strengths: [],
      temperament: [],
    },
    rider: { level: "INTERMEDIATE", goal: null, discipline: "DRESSAGE" },
    sessions: [],
    appointments: [],
    journal: [],
    expenses: [],
    weights: [],
    forecast: null,
    partnerDays: [],
    ...patch,
  } as CoachContext;
}

describe("« Comment va … aujourd'hui ? » (1.4.0)", () => {
  it("4 réponses en un toucher", () => {
    expect(CHECKIN_STATES).toEqual(["fit", "stiff", "tired", "lame"]);
  });

  it("une réponse ne vaut que pour le jour même", () => {
    const state = withCheckIn({}, "h1", "stiff", now);
    expect(todayCheckIn(state, "h1", now)).toBe("stiff");
    expect(todayCheckIn(state, "h1", new Date(2026, 11, 10, 8))).toBeNull();
    expect(todayCheckIn(state, "h2", now)).toBeNull();
  });

  it("la réponse : jamais de diagnostic, le vétérinaire s'il boite", () => {
    expect(checkInReply("lame", "Floy")).toContain("vétérinaire");
    expect(checkInReply("fit", "Floy")).toContain("Floy");
  });

  it("il boite : pas de séance aujourd'hui", () => {
    const c = buildConstraints(buildCoachFacts(ctx({ checkIn: { date: now, state: "lame" } }), now));
    expect(c.restRequired).toBe(true);
    expect(c.rules.some((r) => r.code === "checkin_lame")).toBe(true);
  });

  it("raide ou fatigué : séance légère et courte aujourd'hui", () => {
    for (const state of ["stiff", "tired"] as const) {
      const c = buildConstraints(buildCoachFacts(ctx({ checkIn: { date: now, state } }), now));
      expect(c.maxIntensity).toBe("LOW");
      expect(c.maxDurationMin).toBeLessThanOrEqual(30);
    }
  });

  it("la réponse d'hier ne change rien à demain", () => {
    const tomorrow = new Date(2026, 11, 10, 10);
    const c = buildConstraints(buildCoachFacts(ctx({ checkIn: { date: now, state: "lame" } }), tomorrow));
    expect(c.rules.some((r) => r.code === "checkin_lame")).toBe(false);
  });
});
