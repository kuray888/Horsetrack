import { describe, expect, it, vi } from "vitest";

vi.mock("@/i18n", () => ({
  t: (s: string, v: Record<string, unknown> = {}) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k])),
}));

import { weekMoodLine, weekNeedLines } from "./weekNeedsText";
import type { WeekNeedsResult } from "./weekNeeds";

function result(over: Partial<WeekNeedsResult> = {}): WeekNeedsResult {
  return {
    weekKey: "2026-11-30",
    bouger: { filled: false, days: 0, target: 3 },
    soigner: { filled: false, reason: null, overdue: false },
    moment: { filled: false, count: 0 },
    filledCount: 0,
    newlyFilled: [],
    mood: "calme",
    complete: false,
    ...over,
  };
}

describe("textes de « La semaine de … »", () => {
  it("n'affiche jamais de pourcentage ni de mot d'échec", () => {
    const all = [
      ...weekNeedLines(result()),
      ...weekNeedLines(result({ soigner: { filled: false, reason: null, overdue: true } })),
      ...weekNeedLines(result({ bouger: { filled: true, days: 4, target: 3 }, moment: { filled: true, count: 2 } })),
    ]
      .map((l) => `${l.title} ${l.detail} ${l.action ?? ""}`)
      .join(" ");
    expect(all).not.toMatch(/%|retard|raté|manqué|perdu|pas monté/i);
  });

  it("Bouger compte des jours, au singulier comme au pluriel", () => {
    expect(weekNeedLines(result({ bouger: { filled: false, days: 1, target: 3 } }))[0].detail).toBe("1 jour sur 3");
    expect(weekNeedLines(result({ bouger: { filled: false, days: 2, target: 3 } }))[0].detail).toBe("2 jours sur 3");
    expect(weekNeedLines(result({ bouger: { filled: true, days: 3, target: 3 } }))[0].detail).toBe("3 jours sur 3");
  });

  it("propose une action seulement pour un besoin vide", () => {
    const lines = weekNeedLines(result({ moment: { filled: true, count: 1 } }));
    expect(lines.map((l) => l.need)).toEqual(["bouger", "soigner", "moment"]);
    expect(lines[0].action).toBeTruthy();
    expect(lines[1].action).toBeTruthy();
    expect(lines[2].action).toBeNull();
  });

  it("dit pourquoi Soigner est rempli", () => {
    const detail = (reason: "done" | "planned" | "up_to_date") =>
      weekNeedLines(result({ soigner: { filled: true, reason, overdue: false } }))[1].detail;
    expect(detail("done")).toBe("Un soin noté cette semaine");
    expect(detail("planned")).toBe("Le prochain soin est prévu");
    expect(detail("up_to_date")).toBe("Ses échéances sont à jour");
  });

  it("une échéance passée invite à reprogrammer, sans reproche", () => {
    expect(weekNeedLines(result({ soigner: { filled: false, reason: null, overdue: true } }))[1].detail).toBe("Une échéance à reprogrammer");
  });

  it("l'humeur suit les besoins, sans accord de genre", () => {
    expect(weekMoodLine("calme", "Floy", 0)).toBe("La semaine commence pour Floy");
    expect(weekMoodLine("calme", "Floy", 1)).toBe("Floy est calme");
    expect(weekMoodLine("content", "Floy", 2)).toBe("Floy profite de sa semaine");
    expect(weekMoodLine("rayonnant", "Floy", 3)).toBe("Semaine complète : Floy rayonne");
  });
});
