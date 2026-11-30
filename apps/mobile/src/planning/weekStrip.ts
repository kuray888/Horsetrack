import type { Category } from "@/today/homeDashboard";
import { categoryOfAppointment, categoryOfSession } from "@/theme/categories";

type EventLike =
  | { kind: "session"; date: Date; session: { activityType: string } }
  | { kind: "appointment"; date: Date; appointment: { type: string } };

export type StripDay = { date: Date; isToday: boolean; categories: Category[] };

/**
 * Bandeau de la semaine en tête du Planning (charte Indigo Lin) : les 7 jours
 * de la semaine en cours, lundi en tête, et une pastille par catégorie
 * présente ce jour-là (au plus 3, dans l'ordre d'apparition). Pur, testé.
 */
export function weekStripDays(events: EventLike[], now: Date): StripDay[] {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const monday = new Date(today);
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + i);
    const cats: Category[] = [];
    for (const e of events) {
      const d = e.date;
      if (d.getFullYear() !== date.getFullYear() || d.getMonth() !== date.getMonth() || d.getDate() !== date.getDate()) continue;
      const c = e.kind === "session" ? categoryOfSession(e.session.activityType) : categoryOfAppointment(e.appointment.type);
      if (!cats.includes(c)) cats.push(c);
    }
    return { date, isToday: date.getTime() === today.getTime(), categories: cats.slice(0, 3) };
  });
}
