import { describe, expect, it, vi } from "vitest";

vi.mock("@/i18n", () => ({
  t: (s: string, v: Record<string, unknown> = {}) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k])),
}));

import { challengeLine } from "./challengeText";
import type { MonthChallenge } from "./monthChallenge";

const c = (count: number, tier: number, target: number, done = false): MonthChallenge => ({
  days: [],
  count,
  tier,
  target,
  remaining: Math.max(0, target - count),
  done,
  daysLeft: 10,
});

describe("texte du défi", () => {
  it("dit toujours le palier suivant et ce qu'il reste", () => {
    expect(challengeLine(c(1, 0, 4))).toBe("Défi du mois : plus que 3 jours pour le palier bronze");
    expect(challengeLine(c(7, 1, 8))).toBe("Défi du mois : plus qu'un jour pour le palier argent");
    expect(challengeLine(c(13, 3, 12, true))).toBe("Défi du mois : or atteint, 13 jours actifs");
  });
});
