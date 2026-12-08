import { formatDate } from "@/lib/dateFormat";
import { t } from "@/i18n";

/** Texte du rappel d'un rendez-vous (titre « Rappel : … », corps « cheval ·
 * date ») — partagé par le formulaire (hooks/useAppointmentForm.ts), la
 * reprogrammation (agenda/store.tsx mergeFromCloud) et la fin de
 * l'onboarding, pour une notification identique partout. Pur, sans React
 * Native : l'aperçu des rappels (onboarding/reminderPreview.ts) le teste. */
export function appointmentReminderContent(
  title: string,
  date: Date,
  time: string,
  location: string,
  horseName: string | null
): { title: string; body: string } {
  return {
    title: t("Rappel : {title}", { title: title }),
    body: `${horseName ? `${horseName} · ` : ""}${formatDate(date)}${time ? t(" à {time}", { time: time }) : ""}${location ? ` · ${location}` : ""}`,
  };
}
