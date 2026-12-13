import { useMemo } from "react";
import type { Horse } from "@/horses/store";
import { useCoachContext } from "@/coach/useCoachContext";
import { useNextBlock } from "@/coach/useNextBlock";
import { possibleFocuses } from "@/coach/program";
import { recommendedProgram, type GoalProgram } from "@/coach/programGoal";
import { useProgramGoal } from "@/coach/programGoalStore";
import { useHorsePremium } from "@/subscription/useHorsePremium";

export type Recommendation = {
  program: GoalProgram;
  /** Le prochain programme personnalisé (Premium), avec sa raison tirée des séances. */
  personal: boolean;
  reason: string | null;
};

/** LE programme conseillé pour ce cheval (coach/programGoal.ts, recommendedProgram). */
export function useRecommendedProgram(horse: Horse | null, now: Date): Recommendation | null {
  const ctx = useCoachContext(horse);
  const next = useNextBlock(horse, now);
  const premium = useHorsePremium(horse);
  const goal = useProgramGoal(horse?.id ?? null);
  return useMemo(() => {
    if (!horse || !ctx) return null;
    const personal: GoalProgram | null = premium && next ? (next.kind === "fitness" ? { kind: "fitness" } : { kind: "focus", focus: next.focus }) : null;
    const r = recommendedProgram({ personal, goal, discipline: horse.discipline ?? null, reopening: horse.fitnessLevel === "REOPENING", possible: possibleFocuses(ctx) });
    return { ...r, reason: r.personal && next ? next.reason : null };
  }, [horse, ctx, next, premium, goal]);
}
