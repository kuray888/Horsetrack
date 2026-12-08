import { describe, expect, it } from "vitest";
import { flotKeys, flotWonText, isFlotKey } from "./flotCelebration";

describe("fête du flot gagné (un par cheval, par saison et par palier)", () => {
  const season = { year: 2026, quarter: 4 };

  it("une clé par palier atteint dans la saison", () => {
    expect(flotKeys("h1", season, 0)).toEqual([]);
    expect(flotKeys("h1", season, 2)).toEqual(["h1:flot-2026-4-1", "h1:flot-2026-4-2"]);
    expect(isFlotKey("h1:flot-2026-4-1")).toBe(true);
    expect(isFlotKey("h1:sessions-10")).toBe(false);
  });

  it("titre et objectif suivant, sans pourcentage", () => {
    expect(flotWonText("Recette", 1)).toEqual({
      title: "Recette a gagné son flot de bronze",
      next: "Prochain : le flot d'argent, à 8 semaines actives",
    });
    expect(flotWonText("Recette", 3).next).toBe("Le plus beau flot de la saison");
  });
});
