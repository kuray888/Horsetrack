import { useEffect } from "react";
import type { Horse } from "@/horses/store";
import type { CoachContext } from "@/coach/facts";
import type { ProgramBlock } from "@/coach/programHistory";
import { recordProgramBlock } from "@/coach/programHistoryStore";
import { adaptBlock, autoHoldDue, blockWeeksView } from "@/coach/programBlock";
import { goalTitle } from "@/coach/programFocus";
import { useProgramPlanning } from "@/coach/useProgramPlanning";
import { track } from "@/lib/analytics";

/** Une fois par programme et par semaine dans la session de l'app (plusieurs cartes montées). */
const done = new Set<string>();

/**
 * L'ajustement automatique (Premium, audit du 2026-12-13) : quand la semaine
 * n'atteindra plus la moitié de ses séances, ou qu'elle a été jugée « Dur »,
 * la suivante reprend la même
 * étape (adaptBlock, `held`), les séances que le programme avait mises au
 * planning suivent, et la carte « Ton programme » le dit. Jamais plus dur,
 * jamais une séance du cavalier.
 */
export function useAutoAdapt(block: ProgramBlock, horse: Horse, ctx: CoachContext | null, premium: boolean, now: Date) {
  const { availability, replacePlanned } = useProgramPlanning(horse, now);
  // Calculé au rendu : un « Dur » donné à la fin de la semaine relance l'effet.
  const due = ctx && premium && !block.id.startsWith("dev:") ? autoHoldDue(block, ctx, now) : null;
  const dueKey = due ? `${due.week}:${due.reason}` : null;
  useEffect(() => {
    // Jamais pour l'aperçu de développement (app/dev-block.tsx) : rien ne s'y enregistre.
    if (!due || !ctx || !availability) return;
    const key = `${block.id}:${due.week}`;
    if (done.has(key)) return;
    done.add(key);
    const r = adaptBlock(block, ctx, availability, now, { held: true });
    if (r.status !== "adapted") return;
    const next = { ...r.block, heldAfterWeek: due.week, heldReason: due.reason, updatedAt: new Date().toISOString() };
    recordProgramBlock(next);
    const fresh = blockWeeksView(next).flatMap((w) => w.sessions).filter((s) => s.date >= r.cut);
    replacePlanned(block, r.cut, fresh, goalTitle(block.kind === "fitness" ? "fitness" : "focus", block.focus, horse.name));
    track("program_block_adapted", { kind: block.kind, held: true, auto: true, week: due.week, reason: due.reason });
    // Une fois : la carte se recalcule avec le programme enregistré.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [block.id, dueKey, !!availability]);
}
