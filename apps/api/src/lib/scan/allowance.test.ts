import { describe, expect, it } from "vitest";
import { FREE_SCANS, PREMIUM_SCANS_PER_MONTH, scanAllowance } from "./allowance";

describe("quota du scan", () => {
  it("3 scans offerts en tout à un compte gratuit", () => {
    expect(FREE_SCANS).toBe(3);
    expect(scanAllowance({ premium: false, usedThisMonth: 0, usedEver: 2 })).toEqual({ allowed: true, left: 1, free: true });
    expect(scanAllowance({ premium: false, usedThisMonth: 0, usedEver: 3 })).toEqual({ allowed: false, left: 0, free: true });
  });

  it("un plafond mensuel pour Premium (garde-fou de coût)", () => {
    expect(scanAllowance({ premium: true, usedThisMonth: PREMIUM_SCANS_PER_MONTH - 1, usedEver: 999 })).toEqual({ allowed: true, left: 1, free: false });
    expect(scanAllowance({ premium: true, usedThisMonth: PREMIUM_SCANS_PER_MONTH, usedEver: 999 }).allowed).toBe(false);
  });
});
