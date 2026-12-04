import { weekStart } from "@/lib/progress";

/**
 * « Planifier ma semaine » (1.4.0) — reprendre en un toucher les séances de la
 * semaine passée. Logique pure, testée (repeatWeek.test.ts).
 *
 * - Le dimanche, on planifie la semaine qui vient ; les autres jours, ce qui
 *   reste de la semaine en cours.
 * - Source : la semaine d'avant la semaine visée, séances faites ou prévues,
 *   hors repos (un repos ne se planifie pas), hors annulées et hors créneaux
 *   réguliers (ils se recréent seuls, cf. planning/slots.ts).
 * - Rien en double : un jour qui a déjà la même activité prévue est sauté.
 */
export type RepeatableSession = {
  id: string;
  horseId: string | null;
  activityType: string;
  customActivityLabel: string | null;
  date: Date;
  time: string;
  durationMinutes: number | null;
  intensity: string | null;
  completed: boolean;
  slotId?: string | null;
  cancelledAt?: Date | null;
};

export type WeekProposal = {
  sourceId: string;
  date: Date;
  activityType: string;
  customActivityLabel: string | null;
  time: string;
  durationMinutes: number | null;
  intensity: string | null;
};

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export function targetWeekStart(now: Date): Date {
  const isSunday = now.getDay() === 0;
  return weekStart(isSunday ? new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) : now);
}

export function repeatLastWeek({ horseId, sessions, now }: { horseId: string; sessions: readonly RepeatableSession[]; now: Date }): WeekProposal[] {
  const target = targetWeekStart(now);
  const source = new Date(target.getFullYear(), target.getMonth(), target.getDate() - 7);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const mine = sessions.filter((s) => s.horseId === horseId && !s.cancelledAt);
  const taken = new Set(
    mine.filter((s) => s.date >= target).map((s) => `${dayKey(s.date)}|${s.activityType}|${s.customActivityLabel ?? ""}`)
  );

  return mine
    .filter((s) => s.date >= source && s.date < target && s.activityType !== "repos" && !s.slotId)
    .sort((a, b) => a.date.getTime() - b.date.getTime() || a.time.localeCompare(b.time))
    .flatMap((s) => {
      const date = new Date(s.date.getFullYear(), s.date.getMonth(), s.date.getDate() + 7);
      const key = `${dayKey(date)}|${s.activityType}|${s.customActivityLabel ?? ""}`;
      if (date < today || taken.has(key)) return [];
      taken.add(key);
      return [
        {
          sourceId: s.id,
          date,
          activityType: s.activityType,
          customActivityLabel: s.customActivityLabel,
          time: s.time,
          durationMinutes: s.durationMinutes,
          intensity: s.intensity,
        },
      ];
    });
}

/**
 * Pourquoi `repeatLastWeek` ne propose rien, pour le dire juste : semaine
 * passée sans séance à reprendre (compte neuf) ; tout déjà repris ; ou
 * seulement des jours déjà passés (planifier un vendredi).
 */
export function emptyPlanReason({
  horseId,
  sessions,
  now,
}: {
  horseId: string;
  sessions: readonly RepeatableSession[];
  now: Date;
}): "nothing" | "planned" | "past" {
  const target = targetWeekStart(now);
  const source = new Date(target.getFullYear(), target.getMonth(), target.getDate() - 7);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const last = sessions.filter(
    (s) => s.horseId === horseId && !s.cancelledAt && s.date >= source && s.date < target && s.activityType !== "repos" && !s.slotId
  );
  if (last.length === 0) return "nothing";
  const stillAhead = last.some((s) => new Date(s.date.getFullYear(), s.date.getMonth(), s.date.getDate() + 7) >= today);
  return stillAhead ? "planned" : "past";
}
