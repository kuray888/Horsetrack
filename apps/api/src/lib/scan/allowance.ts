/** Scans offerts à un compte gratuit, une fois pour toutes (décision du
 * 2026-12-04, comme les 3 questions du coach) ; ensuite Premium. */
export const FREE_SCANS = 3;
/** Garde-fou de coût par compte Premium (le plafond mensuel global du coach
 * s'applique aussi, cf. coach/config.ts monthlyBudgetUsd). */
export const PREMIUM_SCANS_PER_MONTH = 40;

/** Logique pure, testée (allowance.test.ts). */
export function scanAllowance(input: { premium: boolean; usedThisMonth: number; usedEver: number }): { allowed: boolean; left: number; free: boolean } {
  if (input.premium) {
    const left = Math.max(0, PREMIUM_SCANS_PER_MONTH - input.usedThisMonth);
    return { allowed: left > 0, left, free: false };
  }
  const left = Math.max(0, FREE_SCANS - input.usedEver);
  return { allowed: left > 0, left, free: true };
}
