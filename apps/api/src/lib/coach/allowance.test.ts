import { describe, expect, it } from "vitest";
import { FREE_QUESTIONS, questionAllowance } from "./allowance";
import { QUOTAS } from "./config";

describe("questions au coach : Premium ou questions offertes", () => {
  it("Premium : le quota du mois, comme avant", () => {
    expect(questionAllowance({ quotas: QUOTAS, usedThisMonth: 4, usedEver: 50 })).toEqual({ allowed: true, left: 26, free: false });
    expect(questionAllowance({ quotas: QUOTAS, usedThisMonth: 30, usedEver: 50 })).toEqual({ allowed: false, left: 0, free: false });
  });

  it("gratuit : 3 questions de bienvenue + 1 par semaine (décision du 2026-12-09)", () => {
    expect(FREE_QUESTIONS).toBe(3);
    // Première semaine : 3 + 1.
    expect(questionAllowance({ quotas: null, usedThisMonth: 0, usedEver: 0, usedThisWeek: 0 })).toEqual({ allowed: true, left: 4, free: true });
    expect(questionAllowance({ quotas: null, usedThisMonth: 0, usedEver: 3, usedThisWeek: 3 })).toEqual({ allowed: true, left: 1, free: true });
    expect(questionAllowance({ quotas: null, usedThisMonth: 0, usedEver: 4, usedThisWeek: 4 })).toEqual({ allowed: false, left: 0, free: true });
  });

  it("les semaines suivantes : une question par semaine, jamais cumulée", () => {
    expect(questionAllowance({ quotas: null, usedThisMonth: 0, usedEver: 4, usedThisWeek: 0 })).toEqual({ allowed: true, left: 1, free: true });
    expect(questionAllowance({ quotas: null, usedThisMonth: 0, usedEver: 9, usedThisWeek: 1 })).toEqual({ allowed: false, left: 0, free: true });
  });

  it("bienvenue entamée une semaine d'avant : le reste se garde", () => {
    expect(questionAllowance({ quotas: null, usedThisMonth: 0, usedEver: 1, usedThisWeek: 0 })).toEqual({ allowed: true, left: 3, free: true });
  });

  it("un ancien abonné a déjà utilisé ses questions de bienvenue, mais garde celle de la semaine", () => {
    expect(questionAllowance({ quotas: null, usedThisMonth: 0, usedEver: 12, usedThisWeek: 0 })).toEqual({ allowed: true, left: 1, free: true });
  });
});
