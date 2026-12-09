import type { CoachQuotas } from "./config";

/** Questions offertes à un compte gratuit : 3 de bienvenue (décision du
 * 2026-11-13), plus 1 par semaine (décision du 2026-12-09) — il revient
 * chaque semaine poser sa question. Les idées de séance et le résumé du
 * mois restent Premium. */
export const FREE_QUESTIONS = 3;
export const FREE_QUESTIONS_PER_WEEK = 1;

/** Peut-il poser une question maintenant, et combien lui en reste-t-il ?
 * `quotas` : null sans Premium. Logique pure, testée dans allowance.test.ts. */
export function questionAllowance(input: {
  quotas: CoachQuotas | null;
  usedThisMonth: number;
  usedEver: number;
  /** Questions posées depuis lundi (semaine en cours). */
  usedThisWeek?: number;
}): { allowed: boolean; left: number; free: boolean } {
  if (input.quotas) {
    const left = Math.max(0, input.quotas.questionsPerMonth - input.usedThisMonth);
    return { allowed: left > 0, left, free: false };
  }
  // Ce qui restait de la bienvenue en début de semaine, plus la question de
  // la semaine ; la semaine non utilisée ne se cumule pas.
  const usedThisWeek = input.usedThisWeek ?? 0;
  const welcomeLeft = Math.max(0, FREE_QUESTIONS - (input.usedEver - usedThisWeek));
  const left = Math.max(0, welcomeLeft + FREE_QUESTIONS_PER_WEEK - usedThisWeek);
  return { allowed: left > 0, left, free: true };
}
