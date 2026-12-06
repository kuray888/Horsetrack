import type { Appointment } from "@/agenda/store";
import type { TrainingSession } from "@/sessions/store";

/** Prochaine séance planifiée (non faite) d'un cheval — utilisé par Chevaux
 * et le Horse Hub (cf. plan Phase 3), même logique que le filtre "À venir"
 * de today.tsx étendu à une date future quelconque. */
export function findNextSession(sessions: TrainingSession[], horseId: string, today: Date): TrainingSession | null {
  return (
    sessions
      .filter((s) => s.horseId === horseId && s.date >= today && !s.completed)
      .sort((a, b) => a.date.getTime() - b.date.getTime())[0] ?? null
  );
}

/** Prochaine échéance de soin (ex: prochain vaccin) d'un cheval — même
 * logique que l'ancien écran Agenda (upcomingDueDates), restreinte à un
 * cheval donné — cf. app/horse/[id]/sante.tsx, qui porte désormais ces
 * échéances. */
export function findNextDue(appointments: Appointment[], horseId: string, today: Date): Appointment | null {
  return (
    appointments
      .filter((a) => a.horseId === horseId && a.nextDueDate && a.nextDueDate >= today && !isDueCovered(a, appointments))
      .sort((a, b) => a.nextDueDate!.getTime() - b.nextDueDate!.getTime())[0] ?? null
  );
}

type DueLike = Pick<Appointment, "id" | "horseId" | "date"> & { type: string };

/**
 * Échéance déjà « couverte » : un rendez-vous du même type est prévu ou fait
 * APRÈS celui qui porte l'échéance, pour le même cheval. Ex. : ferrure du
 * 20 octobre, échéance « dans 6 semaines » au 1er décembre, mais une ferrure
 * est déjà planifiée demain → plus rien « à surveiller ». Avant, l'alerte
 * « Maréchal-ferrant dans 8 jours » restait affichée à côté du rendez-vous
 * déjà pris (retour TestFlight du 01/12).
 */
export function isDueCovered(source: DueLike, appointments: readonly DueLike[]): boolean {
  return appointments.some(
    (b) => b.id !== source.id && b.horseId === source.horseId && b.type === source.type && b.date.getTime() > source.date.getTime()
  );
}

/** Prochain concours d'un cheval (type "concours", date future) — distinct de
 * findNextDue (qui porte sur nextDueDate, une échéance de soin, pas la date
 * du rendez-vous lui-même). */
export function findNextCompetition(appointments: Appointment[], horseId: string, today: Date): Appointment | null {
  return (
    appointments
      .filter((a) => a.horseId === horseId && a.type === "concours" && a.date >= today)
      .sort((a, b) => a.date.getTime() - b.date.getTime())[0] ?? null
  );
}
