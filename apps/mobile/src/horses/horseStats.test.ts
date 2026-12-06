import { describe, expect, it } from "vitest";
import { horseStats } from "@/horses/horseStats";

const s = (over: Partial<{ horseId: string; completed: boolean; durationMinutes: number | null; activityType: string }> = {}) => ({
  horseId: "h1",
  completed: true,
  durationMinutes: 45,
  activityType: "dressage",
  ...over,
});

describe("horseStats", () => {
  it("compte les séances faites de ce cheval et additionne leur durée", () => {
    const r = horseStats({ horseId: "h1", sessions: [s(), s({ durationMinutes: 30 }), s({ durationMinutes: null })], streakWeeks: 11, weightKg: 550 });
    expect(r).toEqual({ sessions: 3, minutes: 75, streakWeeks: 11, weightKg: 550 });
  });
  it("ignore les séances prévues, les repos et les autres chevaux", () => {
    const r = horseStats({
      horseId: "h1",
      sessions: [s({ completed: false }), s({ activityType: "repos" }), s({ horseId: "h2" })],
      streakWeeks: 0,
      weightKg: 0,
    });
    expect(r).toEqual({ sessions: 0, minutes: 0, streakWeeks: 0, weightKg: null });
  });
});
