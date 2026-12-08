import { describe, expect, it } from "vitest";
import { ROSETTE_TIERS, flotSegments, seasonOf, seasonRosette } from "./seasonRosette";

const H = "h1";
const s = (date: Date, activityType = "dressage", completed = true, horseId = H) => ({ horseId, date, completed, activityType, durationMinutes: 45 });
// Vendredi 4 décembre 2026 : saison d'hiver = 4e trimestre (oct.–déc.).
const NOW = new Date(2026, 11, 4, 12);

describe("saison", () => {
  it("est le trimestre civil", () => {
    expect(seasonOf(NOW)).toMatchObject({ year: 2026, quarter: 4, start: new Date(2026, 9, 1), end: new Date(2027, 0, 1) });
    expect(seasonOf(new Date(2027, 1, 10))).toMatchObject({ year: 2027, quarter: 1 });
  });
});

describe("rosette de la saison", () => {
  it("un ruban par semaine active, dans l'ordre, avec ses catégories", () => {
    const r = seasonRosette({
      horseId: H,
      sessions: [s(new Date(2026, 9, 5)), s(new Date(2026, 9, 7), "repos"), s(new Date(2026, 9, 20))],
      appointments: [{ horseId: H, date: new Date(2026, 9, 21), type: "vaccination" }],
      journal: [{ horseId: H, date: new Date(2026, 10, 2) }],
      now: NOW,
    });
    expect(r.ribbons.map((x) => [x.weekKey, x.cats])).toEqual([
      ["2026-10-05", ["bouger"]],
      ["2026-10-19", ["bouger", "soin"]],
      ["2026-11-02", ["souvenir"]],
    ]);
    expect(r.tier).toBe(0);
    expect(r.nextTierAt).toBe(4);
  });

  it("paliers bronze 4, argent 8, or 12 ; jamais au-delà de l'or", () => {
    expect(ROSETTE_TIERS).toEqual([4, 8, 12]);
    const weeks = (n: number) => Array.from({ length: n }, (_, i) => s(new Date(2026, 9, 5 + i * 7)));
    expect(seasonRosette({ horseId: H, sessions: weeks(4), now: NOW }).tier).toBe(1);
    expect(seasonRosette({ horseId: H, sessions: weeks(8), now: NOW }).tier).toBe(2);
    const gold = seasonRosette({ horseId: H, sessions: weeks(12), now: new Date(2026, 11, 31, 12) });
    expect(gold.tier).toBe(3);
    expect(gold.nextTierAt).toBeNull();
  });

  it("ignore les séances prévues, l'avenir, les autres chevaux et les rendez-vous qui ne sont pas des soins", () => {
    const r = seasonRosette({
      horseId: H,
      sessions: [s(new Date(2026, 9, 5), "dressage", false), s(new Date(2026, 11, 20)), s(new Date(2026, 9, 6), "cso", true, "autre")],
      appointments: [{ horseId: H, date: new Date(2026, 9, 12), type: "concours" }],
      now: NOW,
    });
    expect(r.ribbons).toEqual([]);
  });

  it("garde les saisons passées en vitrine, la plus récente d'abord, sans les saisons vides", () => {
    const r = seasonRosette({
      horseId: H,
      sessions: [
        ...Array.from({ length: 5 }, (_, i) => s(new Date(2026, 6, 6 + i * 7))),
        s(new Date(2026, 0, 12)),
      ],
      now: NOW,
    });
    expect(r.past).toEqual([
      { year: 2026, quarter: 3, ribbons: 5, tier: 1 },
      { year: 2026, quarter: 1, ribbons: 1, tier: 0 },
    ]);
  });
});

describe("flotSegments (frise du flot : 3 groupes de 4 semaines)", () => {
  it("2 rubans : 2 cases pleines dans le bronze, rien de gagné", () => {
    expect(flotSegments(2)).toEqual([
      { tier: 1, filled: 2, reached: false },
      { tier: 2, filled: 0, reached: false },
      { tier: 3, filled: 0, reached: false },
    ]);
  });

  it("9 rubans : bronze et argent gagnés, une case dans l'or", () => {
    expect(flotSegments(9).map((s) => [s.filled, s.reached])).toEqual([
      [4, true],
      [4, true],
      [1, false],
    ]);
  });

  it("13 rubans (saison pleine) : tout est rempli, jamais plus de 4 par groupe", () => {
    expect(flotSegments(13).every((s) => s.filled === 4 && s.reached)).toBe(true);
  });
});
