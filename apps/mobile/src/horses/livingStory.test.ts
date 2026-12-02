import { describe, expect, it, vi } from "vitest";

vi.mock("@/i18n", () => ({
  t: (s: string, v: Record<string, unknown> = {}) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k])),
}));

import { gesturesThisMonth, whyMood } from "./livingStory";

describe("écran Mon cheval", () => {
  it("dit pourquoi, sans reproche", () => {
    const r = whyMood({ daysSinceActivity: 4, streakWeeks: 6, gestureToday: false, jokerHolding: true });
    expect(r.map((x) => x.key)).toEqual(["last", "streak", "joker", "gesture"]);
    expect(r[0].text).toBe("Dernière activité notée il y a 4 jours.");
    expect(whyMood({ daysSinceActivity: null, streakWeeks: 0, gestureToday: false, jokerHolding: false })[0].key).toBe("start");
  });

  it("compte les gestes du mois seulement", () => {
    const log = {
      h: [
        { kind: "carotte" as const, at: new Date(2026, 11, 1, 9).toISOString() },
        { kind: "calin" as const, at: new Date(2026, 11, 2, 9).toISOString() },
        { kind: "carotte" as const, at: new Date(2026, 10, 30, 9).toISOString() },
      ],
    };
    expect(gesturesThisMonth(log, "h", new Date(2026, 11, 2, 12))).toEqual({ carotte: 1, pansage: 0, calin: 1 });
  });
});
