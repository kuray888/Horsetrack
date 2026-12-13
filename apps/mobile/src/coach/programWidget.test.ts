import { describe, expect, it } from "vitest";
import { programWidget } from "./programWidget";
import type { ProgramBlock } from "./programHistory";

const NOW = new Date(2026, 11, 16, 10); // mercredi
const block: ProgramBlock = {
  id: "b",
  horseId: "h",
  kind: "focus",
  focus: "flat",
  startedAt: "2026-12-07",
  weeks: 6,
  exerciseIds: [],
  sessions: [
    { date: "2026-12-08", type: "DRESSAGE_BASICS", durationMin: 45, intensity: "MEDIUM", exerciseIds: [] },
    { date: "2026-12-16", type: "ASSOUPLISSEMENT", durationMin: 45, intensity: "LOW", exerciseIds: [] },
    { date: "2026-12-18", type: "DRESSAGE_BASICS", durationMin: 45, intensity: "MEDIUM", exerciseIds: [] },
  ],
};
const done = (d: Date) => ({ date: d, activityType: "dressage" as const, durationMinutes: 45, intensity: "medium" as const, completed: true });

describe("widget « Son programme »", () => {
  it("semaine, séances faites et prochaine séance (aujourd'hui tant qu'elle n'est pas faite)", () => {
    const w = programWidget(block, [done(new Date(2026, 11, 8))], "Gin", NOW);
    expect(w).toMatchObject({ title: "Progresser sur le plat", week: 2, totalWeeks: 6, done: 1, planned: 3, nextDay: "2026-12-16" });
    expect(w?.nextTitle).toBeTruthy();
    expect(programWidget(block, [done(new Date(2026, 11, 8)), done(new Date(2026, 11, 16, 9))], "Gin", NOW)?.nextDay).toBe("2026-12-18");
  });

  it("rien sans bloc en cours, ni une fois le bloc fini", () => {
    expect(programWidget(null, [], "Gin", NOW)).toBeNull();
    expect(programWidget(block, [], "Gin", new Date(2027, 1, 1))).toBeNull();
  });
});
