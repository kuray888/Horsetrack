import { describe, expect, it } from "vitest";
import { DEFAULT_AVAILABILITY, availabilityFor, offeredDay, withAvailability, workloadFromDays } from "./availability";

describe("disponibilités du cavalier (jours et durée), par cheval", () => {
  it("par défaut : tous les jours, 45 min", () => {
    expect(availabilityFor({}, "h1")).toEqual(DEFAULT_AVAILABILITY);
  });

  it("réglées pour un cheval : jours triés, sans doublon, durée bornée", () => {
    const s = withAvailability({}, "h1", { weekdays: [6, 1, 6], minutes: 500 });
    expect(availabilityFor(s, "h1")).toEqual({ weekdays: [1, 6], minutes: 120 });
    expect(availabilityFor(s, "h2")).toEqual(DEFAULT_AVAILABILITY);
  });

  it("aucun jour coché : on garde au moins un jour (le samedi)", () => {
    expect(availabilityFor(withAvailability({}, "h1", { weekdays: [], minutes: 30 }), "h1").weekdays).toEqual([6]);
  });
});

describe("séance offerte (compte gratuit) : un seul jour, jamais une autre", () => {
  const week = "2026-12-07";
  it("jamais offerte : la première séance proposée l'est", () => {
    expect(offeredDay(null, week, ["2026-12-08", "2026-12-10"])).toBe("2026-12-08");
  });
  it("déjà offerte cette semaine : toujours ce jour-là, même quand il n'est plus proposé", () => {
    const used = { week, day: "2026-12-08" };
    expect(offeredDay(used, week, ["2026-12-08", "2026-12-10"])).toBe("2026-12-08");
    expect(offeredDay(used, week, ["2026-12-10"])).toBeNull();
  });
  it("une autre semaine : plus rien d'offert", () => {
    expect(offeredDay({ week, day: "2026-12-08" }, "2026-12-14", ["2026-12-15"])).toBeNull();
  });
  it("aucune séance proposée : rien", () => {
    expect(offeredDay(null, week, [])).toBeNull();
  });
});

describe("rythme de la semaine déduit des jours cochés (onboarding avec le coach)", () => {
  it("1-2 jours, 3-4, 5-6, tous les jours", () => {
    expect(workloadFromDays(2)).toBe("ONE_TO_TWO");
    expect(workloadFromDays(3)).toBe("THREE_TO_FOUR");
    expect(workloadFromDays(4)).toBe("THREE_TO_FOUR");
    expect(workloadFromDays(6)).toBe("FIVE_TO_SIX");
    expect(workloadFromDays(7)).toBe("DAILY");
  });
});
