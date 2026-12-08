import { describe, expect, it } from "vitest";
import { barFraction, ribbonDelay, shouldPop } from "./motionLogic";

describe("barFraction (barres de progression animées)", () => {
  it("rapport borné entre un minimum visible et 1", () => {
    expect(barFraction(6, 10)).toBe(0.6);
    expect(barFraction(0, 10)).toBe(0.04);
    expect(barFraction(12, 10)).toBe(1);
  });

  it("cible nulle ou absurde : barre vide visible, jamais NaN", () => {
    expect(barFraction(3, 0)).toBe(0.04);
    expect(barFraction(Number.NaN, 10)).toBe(0.04);
  });
});

describe("shouldPop (la coche « saute » seulement quand on vient de la remplir)", () => {
  it("passage de faux à vrai après le premier affichage : oui", () => {
    expect(shouldPop({ wasOn: false, isOn: true, mounted: true, reduceMotion: false })).toBe(true);
  });

  it("déjà coché à l'ouverture de l'écran : non (rien ne saute au chargement)", () => {
    expect(shouldPop({ wasOn: false, isOn: true, mounted: false, reduceMotion: false })).toBe(false);
  });

  it("décocher, rester coché ou « Réduire les animations » : non", () => {
    expect(shouldPop({ wasOn: true, isOn: false, mounted: true, reduceMotion: false })).toBe(false);
    expect(shouldPop({ wasOn: true, isOn: true, mounted: true, reduceMotion: false })).toBe(false);
    expect(shouldPop({ wasOn: false, isOn: true, mounted: true, reduceMotion: true })).toBe(false);
  });
});

describe("ribbonDelay (les rubans du flot apparaissent un par un)", () => {
  it("un pas régulier entre deux rubans", () => {
    expect(ribbonDelay(0, 4)).toBe(0);
    expect(ribbonDelay(1, 4)).toBe(70);
    expect(ribbonDelay(3, 4)).toBe(210);
  });

  it("une saison pleine reste courte : le dernier ruban part avant 600 ms", () => {
    expect(ribbonDelay(12, 13)).toBeLessThanOrEqual(600);
    expect(ribbonDelay(12, 13)).toBeGreaterThan(ribbonDelay(11, 13));
  });
});
