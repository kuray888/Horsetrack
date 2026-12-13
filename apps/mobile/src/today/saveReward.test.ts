import { describe, expect, it, vi } from "vitest";

vi.mock("@/i18n", () => ({
  t: (s: string, v: Record<string, unknown> = {}) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k])),
}));

import { saveRewardContent, type RewardFacts } from "./saveReward";
import type { WeekNeedsResult } from "./weekNeeds";

function week(over: Partial<WeekNeedsResult> = {}): WeekNeedsResult {
  return {
    weekKey: "2026-11-30",
    bouger: { filled: false, days: 1, target: 3 },
    soigner: { filled: false, reason: null, overdue: false },
    moment: { filled: false, count: 0 },
    filledCount: 0,
    newlyFilled: [],
    mood: "calme",
    complete: false,
    ...over,
  };
}
const facts: RewardFacts = { monthSessions: 7, monthMinutes: 330, monthMemories: 2 };
const never = () => 0.99;
const always = () => 0;

describe("récompense juste après une saisie", () => {
  it("dit ce que la saisie a changé : le besoin rempli", () => {
    const r = saveRewardContent({ kind: "session", horseName: "Floy", week: week({ bouger: { filled: true, days: 3, target: 3 }, newlyFilled: ["bouger"], filledCount: 1 }), facts, random: never });
    expect(r.title).toBe("Séance notée");
    expect(r.line).toBe("Bouger : c'est fait pour cette semaine");
    expect(r.celebrate).toBe(false);
    expect(r.filled).toEqual({ bouger: true, soigner: false, moment: false });
    expect(r.justFilled).toBe("bouger");
  });

  it("sinon, où en est la semaine, sans pourcentage", () => {
    const r = saveRewardContent({ kind: "session", horseName: "Floy", week: week({ bouger: { filled: false, days: 2, target: 3 } }), facts, random: never });
    expect(r.line).toBe("2 jours actifs sur 3 cette semaine");
  });

  it("fête la semaine complète (confettis)", () => {
    const r = saveRewardContent({
      kind: "memory",
      horseName: "Floy",
      week: week({ newlyFilled: ["moment"], filledCount: 3, complete: true, mood: "rayonnant" }),
      facts,
      random: never,
    });
    expect(r.title).toBe("Souvenir ajouté");
    expect(r.line).toBe("Semaine complète : Floy rayonne");
    expect(r.celebrate).toBe(true);
  });

  it("de temps en temps, un fait réel du mois", () => {
    const r = saveRewardContent({ kind: "session", horseName: "Floy", week: week(), facts, random: always });
    expect(r.fact).toBe("7 séances avec Floy ce mois-ci, 5 h 30 en selle");
    expect(saveRewardContent({ kind: "session", horseName: "Floy", week: week(), facts, random: never }).fact).toBeNull();
  });

  it("pas de fait sans données, et jamais de chiffre à zéro", () => {
    expect(saveRewardContent({ kind: "care", horseName: "Floy", week: week(), facts: { monthSessions: 0, monthMinutes: 0, monthMemories: 0 }, random: always }).fact).toBeNull();
  });

  it("un soin et une dépense ont leur titre", () => {
    expect(saveRewardContent({ kind: "care", horseName: "Floy", week: week(), facts, random: never }).title).toBe("Soin noté");
    expect(saveRewardContent({ kind: "expense", horseName: "Floy", week: week(), facts, random: never }).title).toBe("Dépense notée");
  });
});

describe("séance notée pendant un programme", () => {
  const block = { done: 5, planned: 18, week: 2, total: 6 };
  it("dit toujours où en est le programme (un vrai chiffre, pas une surprise)", () => {
    const r = saveRewardContent({ kind: "session", horseName: "Floy", week: week(), facts, block, random: never });
    expect(r.fact).toBe("Son programme : 5 séances faites sur 18, semaine 2 sur 6");
  });
  it("un soin ou un souvenir ne parle pas du programme", () => {
    const r = saveRewardContent({ kind: "care", horseName: "Floy", week: week(), facts, block, random: never });
    expect(r.fact).toBeNull();
  });
});

describe("fin de semaine du programme : fêtée (décision du 2026-12-13)", () => {
  it("semaine du programme complète : la récompense le dit et annonce la suivante", () => {
    const c = saveRewardContent({ kind: "session", horseName: "Éclair", week: week(), facts, block: { done: 3, planned: 18, week: 1, total: 6, weekComplete: true }, random: never });
    expect(c.fact).toBe("Semaine 1 du programme : faite. La semaine 2 est prête pour Éclair.");
  });
  it("dernière semaine complète : le bilan l'attend", () => {
    const c = saveRewardContent({ kind: "session", horseName: "Éclair", week: week(), facts, block: { done: 18, planned: 18, week: 6, total: 6, weekComplete: true }, random: never });
    expect(c.fact).toBe("Dernière semaine du programme : faite. Son bilan t'attend.");
  });
  it("semaine pas encore complète : le compte habituel", () => {
    const c = saveRewardContent({ kind: "session", horseName: "Éclair", week: week(), facts, block: { done: 2, planned: 18, week: 1, total: 6, weekComplete: false }, random: never });
    expect(c.fact).toBe("Son programme : 2 séances faites sur 18, semaine 1 sur 6");
  });
});
