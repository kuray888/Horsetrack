import { useEffect, useMemo } from "react";
import type { Horse } from "@/horses/store";
import type { Appointment, JournalEntry } from "@/agenda/store";
import type { TrainingSession } from "@/sessions/store";
import { defaultWeeklyTarget, weekKey, weekNeeds } from "@/today/weekNeeds";
import { latchedFor, targetFor } from "@/today/weekNeedsState";
import { latchWeekNeeds, useWeekNeedsLoaded, useWeekNeedsState } from "@/today/weekNeedsStore";
import { hapticSuccess } from "@/lib/haptics";
import { track } from "@/lib/analytics";

/**
 * « La semaine de {cheval} » : calcul (today/weekNeeds.ts), objectif réglé
 * et verrou de la semaine (rien ne baisse avant dimanche soir). Tant que
 * l'état n'est pas lu, rien n'est renvoyé : ni affichage faux, ni verrou.
 */
export function useWeekNeeds({
  horse,
  sessions,
  appointments,
  journal,
  now,
}: {
  horse: Pick<Horse, "id" | "workload">;
  sessions: TrainingSession[];
  appointments: Appointment[];
  journal: JournalEntry[];
  now: Date;
}) {
  const state = useWeekNeedsState();
  const loaded = useWeekNeedsLoaded();
  const key = weekKey(now);
  const target = targetFor(state, horse.id, defaultWeeklyTarget(horse.workload));
  const latched = useMemo(() => latchedFor(state, horse.id, key), [state, horse.id, key]);

  const result = useMemo(
    () => (loaded ? weekNeeds({ horseId: horse.id, sessions, appointments, journal, now, target, latched }) : null),
    [loaded, horse.id, sessions, appointments, journal, now, target, latched]
  );

  // Verrouille ce qui vient d'être rempli (hors rendu : écriture locale).
  const newly = result?.newlyFilled.join(",") ?? "";
  useEffect(() => {
    if (!result || result.newlyFilled.length === 0) return;
    for (const need of result.newlyFilled) track("week_need_filled", { need, target: result.bouger.target });
    latchWeekNeeds(horse.id, result.weekKey, result.newlyFilled, result.bouger.target);
    if (result.complete) {
      track("week_completed", { target: result.bouger.target });
      hapticSuccess();
    }
    // Une fois par nouveau besoin rempli.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [horse.id, newly]);

  return result;
}
