import { describe, expect, it } from "vitest";
import { tailoredFor } from "./tailored";

describe("« Fait pour {cheval} »", () => {
  it("dit seulement ce que le programme a pris en compte", () => {
    const parts = tailoredFor({ riderLevel: "GALOP_1_4", weekdays: [6, 2, 4], minutes: 45, ageYears: 12, grounds: { poles: true, jumps: false, trails: true }, skill: "transitions", levelShift: 1 });
    expect(parts[0]).toBe("Les transitions");
    expect(parts).toContain("Galop 1 à 4");
    expect(parts).toContain("45 min au plus");
    expect(parts).toContain("12 ans");
    expect(parts).toContain("Sans obstacles");
    expect(parts).not.toContain("Sans barres");
    expect(parts).toContain("Un cran plus haut que le dernier programme");
    // Les jours dans l'ordre de la semaine.
    expect(parts.find((p) => p.includes(","))).toMatch(/^mar.*jeu.*sam/);
  });
  it("rien d'inventé quand on ne sait pas", () => {
    expect(tailoredFor({ riderLevel: null, weekdays: [1, 2, 3, 4, 5, 6, 7], minutes: 60, ageYears: null })).toEqual(["Tous les jours", "60 min au plus"]);
  });
});

describe("tailoredFor : ce qui a coincé", () => {
  it("le dit quand la compétence vient de « Ce qui a coincé ? »", async () => {
    const { tailoredFor } = await import("@/coach/tailored");
    const out = tailoredFor({ riderLevel: null, weekdays: [], minutes: 45, ageYears: null, skill: "transitions", skillFromWorkOn: true });
    expect(out[0]).toBe("Ce qui a coincé : Les transitions");
  });
});

describe("« Fait pour … » dit où il monte (décision du 2026-12-13)", () => {
  it("lieux, taille de la carrière, cavalettis", () => {
    const out = tailoredFor({ riderLevel: null, weekdays: [], minutes: 45, ageYears: null, grounds: { poles: true, jumps: true, trails: true, places: ["arena", "trails"], arenaSize: "20x60", cavaletti: false } });
    expect(out).toContain("Carrière 20 × 60 m, extérieur");
    expect(out).toContain("Sans cavalettis");
    expect(out).not.toContain("Sans chemins");
  });
});
