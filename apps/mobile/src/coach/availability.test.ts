import { describe, expect, it } from "vitest";
import { DEFAULT_AVAILABILITY, availabilityFor, freeOfferAvailable, withAvailability } from "./availability";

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

describe("séance offerte (compte gratuit) : une seule, visible toute sa semaine", () => {
  it("jamais utilisée : disponible", () => {
    expect(freeOfferAvailable(null, "2026-W44")).toBe(true);
  });
  it("utilisée cette semaine : toujours visible ; une autre semaine : plus offerte", () => {
    expect(freeOfferAvailable("2026-W44", "2026-W44")).toBe(true);
    expect(freeOfferAvailable("2026-W44", "2026-W45")).toBe(false);
  });
});
