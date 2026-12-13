import { describe, expect, it, vi } from "vitest";
import { programEventsToSend } from "@/coach/programMetrics";

vi.mock("@/lib/localStore", () => ({ readJson: async () => [], writeJson: async () => true }));
vi.mock("@/lib/analytics", () => ({ track: () => {} }));

const stats = { week: 1, done: 1, planned: 18, first: true, daysSinceStart: 1, weekComplete: false };

describe("mesures d'un programme : une fois chacune", () => {
  it("la 1re séance n'est « first » qu'une fois", () => {
    expect(programEventsToSend(stats, "b", "focus", new Set())[0]).toMatchObject({ props: { first: true }, key: "b:first" });
    expect(programEventsToSend(stats, "b", "focus", new Set(["b:first"]))[0]).toMatchObject({ props: { first: false }, key: null });
  });
  it("une semaine complète ne part qu'une fois", () => {
    const full = { ...stats, first: false, weekComplete: true };
    expect(programEventsToSend(full, "b", "focus", new Set()).map((e) => e.name)).toContain("program_week_completed");
    expect(programEventsToSend(full, "b", "focus", new Set(["b:w1"])).map((e) => e.name)).not.toContain("program_week_completed");
  });
});
