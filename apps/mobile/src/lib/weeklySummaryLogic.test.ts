import { describe, expect, it, vi } from "vitest";

vi.mock("@/i18n", () => ({
  t: (s: string, v: Record<string, unknown> = {}) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k])),
}));

import { weeklySummaryMessage, weeklySummaryUrl } from "./weeklySummaryLogic";

describe("notification du dimanche soir", () => {
  it("invite à planifier la semaine, sans pourcentage, sans emoji, sans reproche", () => {
    for (const done of [0, 1, 4]) {
      const { title, body } = weeklySummaryMessage("Floy", done);
      const all = `${title} ${body}`;
      expect(all).not.toMatch(/%|\p{Extended_Pictographic}|pas finie|à toi de jouer|Pas de séance/u);
      expect(title).toBe("Ta semaine avec Floy");
    }
  });

  it("dit ce qui a été fait quand il y a quelque chose", () => {
    expect(weeklySummaryMessage("Floy", 1).body).toBe("1 jour actif cette semaine. Prépare la suivante en un toucher.");
    expect(weeklySummaryMessage("Floy", 3).body).toBe("3 jours actifs cette semaine. Prépare la suivante en un toucher.");
    expect(weeklySummaryMessage("Floy", 0).body).toBe("Prépare la semaine de Floy en un toucher.");
  });

  it("ouvre « Planifier ma semaine » pour ce cheval", () => {
    expect(weeklySummaryUrl("h1")).toBe("/plan-week?horse=h1");
  });
});
