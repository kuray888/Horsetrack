import { isDueCovered } from "@/agenda/upcoming";

/**
 * Carnet de santé « à jour » (1.4.0) — logique pure, testée
 * (careStatus.test.ts). Pour chaque soin courant : où on en est et la
 * prochaine date utile. Mêmes règles que le besoin « Soigner » de
 * « La semaine de … » (cf. today/weekNeeds.ts) : une échéance passée mais
 * couverte par un rendez-vous pris n'est pas « à reprogrammer ».
 *
 * États, du plus rassurant au plus neutre — jamais « en retard » à l'écran :
 * - planned : un rendez-vous est pris (date = ce rendez-vous) ;
 * - up_to_date : échéance connue, pas encore passée (date = l'échéance) ;
 * - overdue : échéance passée, rien de pris (date = l'échéance), à reprogrammer ;
 * - recorded : soin noté, sans échéance (date = null) ;
 * - none : rien de noté.
 */
export const CARE_STATUS_TYPES = ["marechal", "vermifuge", "vaccination", "dentiste"] as const;
export type CareStatusType = (typeof CARE_STATUS_TYPES)[number];
export type CareState = "planned" | "up_to_date" | "overdue" | "recorded" | "none";
export type CareStatus = { type: CareStatusType; state: CareState; date: Date | null; lastDate: Date | null };

type AppointmentLike = { id: string; horseId: string | null; type: string; date: Date; nextDueDate?: Date | null };

const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

export function careStatuses({ horseId, appointments, now }: { horseId: string; appointments: readonly AppointmentLike[]; now: Date }): CareStatus[] {
  const today = dayStart(now);
  return CARE_STATUS_TYPES.map((type) => {
    const mine = appointments.filter((a) => a.horseId === horseId && a.type === type);
    const past = mine.filter((a) => a.date.getTime() <= now.getTime()).sort((a, b) => b.date.getTime() - a.date.getTime());
    const lastDate = past[0]?.date ?? null;
    const next = mine.filter((a) => a.date.getTime() > now.getTime()).sort((a, b) => a.date.getTime() - b.date.getTime())[0];
    if (next) return { type, state: "planned", date: next.date, lastDate };
    // Échéance portée par le dernier soin qui en a une, et pas déjà couverte.
    const dueSource = mine
      .filter((a) => a.nextDueDate && !isDueCovered(a, mine))
      .sort((a, b) => b.date.getTime() - a.date.getTime())[0];
    if (dueSource?.nextDueDate) {
      const due = dueSource.nextDueDate;
      return { type, state: dayStart(due) >= today ? "up_to_date" : "overdue", date: due, lastDate };
    }
    if (lastDate) return { type, state: "recorded", date: null, lastDate };
    return { type, state: "none", date: null, lastDate: null };
  });
}

/** Carnet « à jour » : rien à reprogrammer, et au moins un soin suivi
 * (prévu ou échéance connue). Un carnet vide n'est pas « à jour ». */
export function careBookUpToDate(statuses: readonly CareStatus[]): boolean {
  return !statuses.some((s) => s.state === "overdue") && statuses.some((s) => s.state === "planned" || s.state === "up_to_date");
}
