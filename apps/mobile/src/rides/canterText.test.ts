import { describe, expect, it, vi } from "vitest";

vi.mock("@/i18n", () => ({
  t: (s: string, v: Record<string, unknown> = {}) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k])),
}));

import { canterComparison } from "./canterText";

describe("comparaison du galop avec le mois dernier", () => {
  it("montre une hausse", () => {
    expect(canterComparison(50)).toBe("Galop : +50 % par rapport au mois dernier");
  });

  it("ne montre ni baisse ni stagnation (jamais « -100 % » en début de mois)", () => {
    expect(canterComparison(-100)).toBeNull();
    expect(canterComparison(-20)).toBeNull();
    expect(canterComparison(0)).toBeNull();
    expect(canterComparison(null)).toBeNull();
  });
});
