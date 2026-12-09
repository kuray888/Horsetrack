import { describe, expect, it } from "vitest";
import { ALL_TIPS_FOR_TESTS, TIP_THEMES, dailyTip, seasonOf } from "./dailyTips";

function day(offset: number, month = 0): Date {
  return new Date(2026, month, 1 + offset, 12);
}

const { GENERAL_TIPS, DISCIPLINE_TIPS, poolFor } = ALL_TIPS_FOR_TESTS;

describe("dailyTip", () => {
  it("reste le même toute la journée", () => {
    expect(dailyTip(new Date(2026, 8, 25, 7))).toEqual(dailyTip(new Date(2026, 8, 25, 22)));
  });

  it("ne se répète pas avant d'avoir fait le tour des conseils de la saison", () => {
    const size = poolFor(day(0)).length;
    const seen = new Set(Array.from({ length: size }, (_, i) => dailyTip(day(i)).id));
    expect(seen.size).toBe(size);
  });

  it("mêle conseils de la discipline et conseils généraux", () => {
    const tips = Array.from({ length: 14 }, (_, i) => dailyTip(day(i), "DRESSAGE").id);
    const dressage = (DISCIPLINE_TIPS.DRESSAGE ?? []).map((t) => t.id);
    expect(tips.some((id) => dressage.includes(id))).toBe(true);
    expect(tips.some((id) => GENERAL_TIPS.some((t) => t.id === id))).toBe(true);
  });

  it("n'a aucun doublon, ni de texte ni d'identifiant", () => {
    const all = [...GENERAL_TIPS, ...Object.values(DISCIPLINE_TIPS).flat()];
    expect(new Set(all.map((t) => t.text)).size).toBe(all.length);
    expect(new Set(all.map((t) => t.id)).size).toBe(all.length);
  });
});

describe("thèmes, détail et sources (1.4.0)", () => {
  it("les 7 thèmes ont chacun au moins deux conseils", () => {
    for (const theme of TIP_THEMES) expect(GENERAL_TIPS.filter((t) => t.theme === theme).length).toBeGreaterThanOrEqual(2);
  });

  it("chaque conseil général s'explique quand on le touche", () => {
    for (const tip of GENERAL_TIPS) expect(tip.detail?.length ?? 0).toBeGreaterThan(40);
  });

  it("une source ne cite qu'un organisme réel de la liste, jamais un titre inventé", () => {
    const allowed = new Set([
      "IFCE, Institut français du cheval et de l'équitation",
      "FFE, manuels officiels de préparation aux Galops",
      "RESPE, réseau d'épidémiosurveillance en pathologie équine",
      "Sécurité routière",
    ]);
    for (const tip of GENERAL_TIPS) if (tip.source) expect(allowed.has(tip.source)).toBe(true);
    expect(GENERAL_TIPS.filter((t) => t.source).length).toBeGreaterThan(10);
  });

  it("un conseil de saison ne sort qu'à sa saison", () => {
    expect(seasonOf(new Date(2026, 3, 10))).toBe("spring");
    expect(seasonOf(new Date(2026, 11, 10))).toBe("winter");
    const spring = poolFor(new Date(2026, 3, 10)).map((t) => t.id);
    const winter = poolFor(new Date(2026, 11, 10)).map((t) => t.id);
    expect(spring).toContain("fourbure-printemps");
    expect(winter).not.toContain("fourbure-printemps");
    expect(winter).toContain("eau-gel");
    expect(spring).not.toContain("eau-gel");
  });

  it("chaque saison a ses conseils de saison", () => {
    for (const month of [0, 3, 6, 9]) {
      expect(poolFor(new Date(2026, month, 10)).some((t) => t.theme === "season")).toBe(true);
    }
  });
});
