import { describe, expect, it } from "vitest";
import { usualSession } from "./usualSession";

const s = (date: Date, patch: object = {}) => ({
  horseId: "h1",
  activityType: "dressage",
  customActivityLabel: null as string | null,
  date,
  durationMinutes: 45 as number | null,
  intensity: "MEDIUM" as string | null,
  completed: true,
  ...patch,
});
const NOW = new Date(2026, 11, 4, 18);

describe("séance « comme d'habitude »", () => {
  it("reprend la dernière séance faite du cheval (hors repos et séances prévues)", () => {
    const u = usualSession("h1", [
      s(new Date(2026, 11, 1), { activityType: "cso", durationMinutes: 60 }),
      s(new Date(2026, 11, 2), { activityType: "repos", durationMinutes: null }),
      s(new Date(2026, 11, 3), { activityType: "longe", durationMinutes: 30, intensity: "LOW" }),
      s(new Date(2026, 11, 5), { activityType: "balade", completed: false }),
      s(new Date(2026, 11, 3, 20), { horseId: "autre", activityType: "plat" }),
    ], NOW);
    expect(u).toEqual({ activityType: "longe", customActivityLabel: null, durationMinutes: 30, intensity: "LOW" });
  });

  it("garde le libellé libre", () => {
    expect(usualSession("h1", [s(new Date(2026, 11, 1), { customActivityLabel: "Pony games" })], NOW)?.customActivityLabel).toBe("Pony games");
  });

  it("rien sans séance faite : le raccourci n'apparaît qu'après la première", () => {
    expect(usualSession("h1", [], NOW)).toBeNull();
    expect(usualSession("h1", [s(new Date(2026, 11, 1), { activityType: "repos" })], NOW)).toBeNull();
  });
});
