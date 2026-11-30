import { describe, expect, it } from "vitest";
import { weekStripDays } from "@/planning/weekStrip";

describe("weekStripDays", () => {
  it("lundi en tête, aujourd'hui repéré, une pastille par catégorie du jour", () => {
    const now = new Date(2026, 11, 2, 10); // mercredi
    const days = weekStripDays(
      [
        { kind: "session", date: new Date(2026, 10, 30), session: { activityType: "cso" } },
        { kind: "session", date: new Date(2026, 10, 30), session: { activityType: "dressage" } },
        { kind: "appointment", date: new Date(2026, 11, 3), appointment: { type: "marechal" } },
        { kind: "session", date: new Date(2026, 11, 6), session: { activityType: "repos" } },
        { kind: "session", date: new Date(2026, 11, 8), session: { activityType: "cso" } },
      ],
      now
    );
    expect(days.map((d) => d.date.getDate())).toEqual([30, 1, 2, 3, 4, 5, 6]);
    expect(days[2].isToday).toBe(true);
    expect(days[0].categories).toEqual(["seance"]);
    expect(days[3].categories).toEqual(["soin"]);
    expect(days[6].categories).toEqual(["repos"]);
  });
});
