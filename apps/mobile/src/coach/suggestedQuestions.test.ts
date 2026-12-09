import { describe, expect, it } from "vitest";
import { suggestedQuestions } from "./suggestedQuestions";

describe("questions suggérées à Gin : la saison, la discipline, son carnet", () => {
  it("4 questions, dont une de saison et une sur son carnet", () => {
    const q = suggestedQuestions(new Date(2026, 11, 9), "SHOW_JUMPING");
    expect(q).toHaveLength(4);
    expect(q.some((x) => /froid|gel|hiver|couverture/i.test(x))).toBe(true);
    expect(q.some((x) => /vermifuge|dépensé/i.test(x))).toBe(true);
    expect(q.some((x) => /barres|obstacle|saut/i.test(x))).toBe(true);
  });
  it("l'été parle de chaleur, pas de froid", () => {
    const q = suggestedQuestions(new Date(2026, 6, 10), "DRESSAGE");
    expect(q.some((x) => /chaleur|chaud/i.test(x))).toBe(true);
    expect(q.some((x) => /froid|gel/i.test(x))).toBe(false);
  });
  it("aucune question qui appelle un diagnostic", () => {
    for (const m of [0, 3, 6, 9]) for (const x of suggestedQuestions(new Date(2026, m, 1), "LEISURE")) expect(x).not.toMatch(/malade|boite|douleur|symptôme|traitement/i);
  });
});
