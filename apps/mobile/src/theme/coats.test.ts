import { describe, expect, it } from "vitest";
import { contrastRatio } from "./palettes";
import { COAT_COLORS, coatColors, horseInitial } from "./coats";

describe("médaillon du cheval sans photo : couleur de sa robe", () => {
  it("chaque robe a une couleur, et l'initiale s'y lit (contraste AA)", () => {
    for (const [coat, c] of Object.entries(COAT_COLORS)) {
      expect(contrastRatio(c.bg, c.fg), coat).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("robe saisie en texte libre : la couleur la plus proche, bai par défaut", () => {
    expect(coatColors("Alezan")).toBe(COAT_COLORS.alezan);
    expect(coatColors("gris pommelé")).toBe(COAT_COLORS.gris_pommele);
    expect(coatColors(null)).toBe(COAT_COLORS.bai);
  });
});

describe("horseInitial", () => {
  it("première lettre en majuscule, accents gardés", () => {
    expect(horseInitial("recette")).toBe("R");
    expect(horseInitial("  éclair ")).toBe("É");
  });

  it("nom vide ou sans lettre : rien (l'icône prend le relais)", () => {
    expect(horseInitial("")).toBeNull();
    expect(horseInitial("  ")).toBeNull();
    expect(horseInitial("123")).toBeNull();
  });
});
