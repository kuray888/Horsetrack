import { describe, expect, it } from "vitest";
import { barFraction, ribbonDelay, segmentOffset, shouldDismissSheet, shouldPop, TYPE_TICK_MS, typedParts, typingStep } from "./motionLogic";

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

describe("shouldDismissSheet (la feuille du « + » se ferme en la tirant vers le bas)", () => {
  it("tirée franchement ou lancée vers le bas : elle se ferme", () => {
    expect(shouldDismissSheet(140, 0)).toBe(true);
    expect(shouldDismissSheet(40, 1200)).toBe(true);
  });

  it("à peine tirée, ou un tremblement rapide sans distance : elle revient", () => {
    expect(shouldDismissSheet(60, 200)).toBe(false);
    expect(shouldDismissSheet(8, 1500)).toBe(false);
    expect(shouldDismissSheet(-50, -900)).toBe(false);
  });
});

describe("segmentOffset (la pastille du sélecteur glisse sous l'onglet choisi)", () => {
  it("deux onglets dans 300 pt, marge et écart de 4 pt", () => {
    expect(segmentOffset(0, 300, 2)).toEqual({ x: 4, width: 144 });
    expect(segmentOffset(1, 300, 2)).toEqual({ x: 152, width: 144 });
  });

  it("largeur pas encore mesurée : rien de faux", () => {
    expect(segmentOffset(1, 0, 2)).toEqual({ x: 4, width: 0 });
  });
});

describe("typedParts (titre de l'onboarding écrit lettre à lettre)", () => {
  it("coupe le titre au nombre de lettres écrites, mot mis en avant compris", () => {
    expect(typedParts("Comment va Recette ?", "Recette", 4)).toEqual({ before: "Comm", accent: "", after: "" });
    expect(typedParts("Comment va Recette ?", "Recette", 14)).toEqual({ before: "Comment va ", accent: "Rec", after: "" });
    expect(typedParts("Comment va Recette ?", "Recette", 99)).toEqual({ before: "Comment va ", accent: "Recette", after: " ?" });
  });

  it("sans mot mis en avant : tout dans « before »", () => {
    expect(typedParts("Bonjour", null, 3)).toEqual({ before: "Bon", accent: "", after: "" });
  });
});

describe("typingStep (vitesse de frappe)", () => {
  it("un titre s'écrit en moins d'une seconde, quelle que soit sa longueur", () => {
    expect(typingStep(20)).toBe(1);
    expect(Math.ceil(120 / typingStep(120)) * TYPE_TICK_MS).toBeLessThanOrEqual(1000);
  });
});
