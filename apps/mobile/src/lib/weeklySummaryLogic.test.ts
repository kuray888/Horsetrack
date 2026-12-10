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

describe("régularité dans la notification du dimanche (1.4.0)", () => {
  it("salue l'activité la plus régulière à partir de 2 séances, sans notification de plus", async () => {
    const { weeklySummaryMessage, weekHighlight } = await import("./weeklySummaryLogic");
    const h = weekHighlight([
      { activityType: "plat", customActivityLabel: null, label: "Plat", completed: true },
      { activityType: "plat", customActivityLabel: null, label: "Plat", completed: true },
      { activityType: "plat", customActivityLabel: null, label: "Plat", completed: true },
      { activityType: "balade", customActivityLabel: null, label: "Balade", completed: true },
      { activityType: "repos", customActivityLabel: null, label: "Repos", completed: true },
      { activityType: "cso", customActivityLabel: null, label: "CSO", completed: false },
    ]);
    expect(h).toEqual({ label: "plat", count: 3 });
    expect(weeklySummaryMessage("Floy", 4, h).body).toBe("Belle régularité : 3 séances de plat cette semaine. Prépare la suivante en un toucher.");
  });

  it("rien à saluer sous 2 séances d'une même activité ; un sigle garde ses majuscules", async () => {
    const { weekHighlight } = await import("./weeklySummaryLogic");
    expect(weekHighlight([{ activityType: "plat", customActivityLabel: null, label: "Plat", completed: true }])).toBeNull();
    expect(
      weekHighlight([
        { activityType: "cso", customActivityLabel: null, label: "CSO", completed: true },
        { activityType: "cso", customActivityLabel: null, label: "CSO", completed: true },
      ])
    ).toEqual({ label: "CSO", count: 2 });
  });
});

describe("dimanche : la semaine qui vient d'un bloc de programme (1.4.0)", () => {
  it("annonce la phase de la semaine prochaine, sans notification de plus", () => {
    const m = weeklySummaryMessage("Floy", 3, null, { week: 3, total: 6, phase: "Travail ciblé" });
    expect(m.body).toContain("3");
    expect(m.body).toContain("Travail ciblé");
  });
  it("sans bloc, le message d'avant", () => {
    expect(weeklySummaryMessage("Floy", 3).body).toBe(weeklySummaryMessage("Floy", 3, null, null).body);
  });
});
