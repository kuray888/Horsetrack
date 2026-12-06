import { describe, expect, it, vi } from "vitest";

vi.mock("@/i18n", () => ({
  t: (s: string, v: Record<string, unknown> = {}) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k])),
}));

import { carnetLine, rosetteProgressLine, seasonShort, seasonTitle } from "./rosetteText";

describe("textes de la rosette", () => {
  it("nomme la saison du trimestre", () => {
    expect(seasonTitle(1, 2027)).toBe("Rosette de l'hiver 2027");
    expect(seasonTitle(2, 2027)).toBe("Rosette du printemps 2027");
    expect(seasonTitle(3, 2027)).toBe("Rosette de l'été 2027");
    expect(seasonTitle(4, 2026)).toBe("Rosette de l'automne 2026");
    expect(seasonShort(3, 2026)).toBe("Été 2026");
  });

  it("dit ce qu'il reste pour le prochain palier, jamais un manque", () => {
    expect(rosetteProgressLine(0, 0, 4)).toBe("Chaque semaine active ajoute un ruban");
    expect(rosetteProgressLine(3, 0, 4)).toBe("3 rubans · plus qu'un pour le bronze");
    expect(rosetteProgressLine(5, 1, 8)).toBe("5 rubans · plus que 3 pour l'argent");
    expect(rosetteProgressLine(1, 0, 4)).toBe("1 ruban · plus que 3 pour le bronze");
    expect(rosetteProgressLine(12, 3, null)).toBe("12 rubans · rosette d'or");
  });

  it("résume le carnet sans les zéros", () => {
    expect(carnetLine({ care: 14, memories: 9, photos: 32 })).toBe("14 soins · 9 souvenirs · 32 photos");
    expect(carnetLine({ care: 1, memories: 0, photos: 1 })).toBe("1 soin · 1 photo");
    expect(carnetLine({ care: 0, memories: 0, photos: 0 })).toBeNull();
  });
});
