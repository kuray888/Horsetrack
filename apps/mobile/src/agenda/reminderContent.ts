import { formatDate } from "@/lib/dateFormat";
import { APPT_META } from "@/agenda/meta";
import type { AppointmentType } from "@/agenda/store";
import { t } from "@/i18n";

export { appointmentReminderContent } from "@/agenda/reminderText";

/** Rappel de prochaine échéance de soin : 3 jours avant à 9h. `trigger` null
 * si ce moment est déjà passé. */
export function nextDueReminderContent(
  apptType: AppointmentType,
  title: string,
  nextDueDate: Date,
  horseName: string | null,
  now: Date = new Date()
): { title: string; body: string; trigger: Date | null } {
  const trigger = new Date(nextDueDate);
  trigger.setDate(trigger.getDate() - 3);
  trigger.setHours(9, 0, 0, 0);
  return {
    title: t("Échéance à venir : {title}", { title: title }),
    body: t("{label} prévu(e) le {formatDate} pour {v}.", { label: APPT_META[apptType].label, formatDate: formatDate(nextDueDate), v: horseName ?? "ton cheval" }),
    trigger: trigger.getTime() > now.getTime() ? trigger : null,
  };
}
