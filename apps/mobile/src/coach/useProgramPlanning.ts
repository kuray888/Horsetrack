import { useMemo } from "react";
import { useSessions, type TrainingSession } from "@/sessions/store";
import { useCoachAvailabilityState } from "@/coach/availabilityStore";
import { availabilityFor } from "@/coach/availability";
import { useWeekNeedsState } from "@/today/weekNeedsStore";
import { targetFor } from "@/today/weekNeedsState";
import { defaultWeeklyTarget } from "@/today/weekNeeds";
import { exerciseById, SESSION_TYPE_INFO } from "@/coach/exerciseLibrary";
import { blockPlannedFuture, onDays, type SessionView } from "@/coach/programBlock";
import type { ProgramBlock } from "@/coach/programHistory";
import type { Horse } from "@/horses/store";
import { t } from "@/i18n";

/** La séance du planning tirée d'une séance de programme. */
export function plannedFromView(s: SessionView, title: string) {
  const lines = s.exerciseIds
    .map((id) => exerciseById(id))
    .filter((e): e is NonNullable<typeof e> => !!e)
    .map((e) => `• ${e.title.replace(/\*\*/g, "")}`);
  return {
    date: s.date,
    activityType: SESSION_TYPE_INFO[s.type].activity as TrainingSession["activityType"],
    durationMinutes: s.durationMin,
    intensity: s.intensity.toLowerCase() as TrainingSession["intensity"],
    notes: [t("Programme : {title}", { title }), ...lines].join("\n"),
  };
}

/**
 * Le planning d'un programme, partagé par la fiche, l'écran du programme et
 * l'ajustement automatique : les disponibilités du cheval, ajouter les
 * séances à venir (jamais en double avec une séance déjà notée ce jour-là),
 * remplacer celles que le programme y avait mises (jamais une séance du
 * cavalier ; rien au planning : rien à remplacer).
 */
export function useProgramPlanning(horse: Horse | null, now: Date) {
  const { sessions, addSession, deleteSession } = useSessions();
  const { availability: allAvailability } = useCoachAvailabilityState();
  const weekNeeds = useWeekNeedsState();
  const availability = useMemo(() => {
    if (!horse) return null;
    const a = availabilityFor(allAvailability, horse.id);
    return { ...a, target: targetFor(weekNeeds, horse.id, defaultWeeklyTarget(horse.workload)) };
  }, [horse, allAvailability, weekNeeds]);

  function addToPlanning(list: SessionView[], title: string, ignoreIds: ReadonlySet<string> = new Set()): number {
    if (!horse) return 0;
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const items = list
      .filter((s) => s.date >= today)
      .map((s) => plannedFromView(s, title))
      .filter((p) => !sessions.some((s) => !ignoreIds.has(s.id) && s.horseId === horse.id && !s.cancelledAt && s.date.toDateString() === p.date.toDateString()));
    for (const [index, p] of items.entries()) {
      addSession({ horseId: horse.id, customActivityLabel: null, time: "", ...p }, { source: "coach", batchSize: items.length, batchIndex: index });
    }
    return items.length;
  }

  /** `days` : seulement ces jours-là (une séance déplacée ou remplacée). */
  function replacePlanned(old: ProgramBlock, cut: Date, fresh: SessionView[], title: string, days?: readonly Date[]): number {
    if (!horse) return 0;
    const owned = onDays(
      blockPlannedFuture(
        old,
        sessions.filter((s) => s.horseId === horse.id && !s.cancelledAt),
        cut
      ),
      days
    );
    if (owned.length === 0) return 0;
    for (const o of owned) deleteSession(o.id);
    return addToPlanning(onDays(fresh, days), title, new Set(owned.map((o) => o.id)));
  }

  return { availability, addToPlanning, replacePlanned };
}
