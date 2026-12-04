import { describe, expect, it } from "vitest";
import { budgetMonthLabels } from "./monthLabel";

describe("libellé du mois de l'historique du budget", () => {
  it("abrège le mois à l'écran (colonne étroite) et garde le nom complet pour VoiceOver", () => {
    const d = new Date(2026, 11, 1);
    const fr = budgetMonthLabels(d, "fr-FR");
    expect(fr.short).toBe("Déc. 2026");
    expect(fr.full).toBe("Décembre 2026");
    expect(fr.short.length).toBeLessThanOrEqual(10);
  });

  it("tient en 10 caractères pour tous les mois, en français et en anglais", () => {
    for (const locale of ["fr-FR", "en-US"]) {
      for (let m = 0; m < 12; m++) expect(budgetMonthLabels(new Date(2026, m, 1), locale).short.length).toBeLessThanOrEqual(10);
    }
  });
});
