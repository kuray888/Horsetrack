import { useMemo } from "react";
import type { Horse } from "@/horses/store";
import { useCoachContext } from "@/coach/useCoachContext";
import { useCoachAvailabilityState } from "@/coach/availabilityStore";
import { availabilityFor } from "@/coach/availability";
import { useWeekNeedsState } from "@/today/weekNeedsStore";
import { targetFor } from "@/today/weekNeedsState";
import { defaultWeeklyTarget } from "@/today/weekNeeds";
import { nextBlock, type NextBlock } from "@/coach/nextBlock";
import { possibleFocuses, type ProgramFocus } from "@/coach/program";
import { activeBlock, goalBlocksBefore } from "@/coach/programHistory";
import { useProgramBlocks, useProgramBlocksReady } from "@/coach/programHistoryStore";

/**
 * Le prochain bloc proposé pour ce cheval, d'après ses séances et les blocs
 * déjà faits (coach/nextBlock.ts). Null tant que l'historique se charge, ou
 * quand un bloc est déjà en cours : un seul à la fois.
 */
export function useNextBlock(horse: Horse | null, now: Date): NextBlock | null {
  const ctx = useCoachContext(horse);
  const blocks = useProgramBlocks();
  const ready = useProgramBlocksReady();
  const { availability } = useCoachAvailabilityState();
  const weekNeeds = useWeekNeedsState();
  const horseId = horse?.id ?? null;
  const workload = horse?.workload;
  const sessions = ctx?.sessions;
  const feels = ctx?.feels;
  // Les règles durables du cheval seulement : l'état du jour n'y change rien.
  const possible = useMemo(() => (ctx ? possibleFocuses(ctx).join() : null), [ctx]);
  return useMemo(() => {
    if (!horseId || !sessions || !ready || possible === null) return null;
    if (activeBlock(blocks, horseId, now)) return null;
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    return nextBlock({
      sessions,
      blocks: goalBlocksBefore(blocks, horseId, tomorrow),
      grounds: availabilityFor(availability, horseId).grounds,
      possible: possible.split(",").filter(Boolean) as ProgramFocus[],
      target: targetFor(weekNeeds, horseId, defaultWeeklyTarget(workload)),
      now,
      feels,
    });
  }, [horseId, workload, sessions, feels, blocks, ready, availability, weekNeeds, now, possible]);
}
