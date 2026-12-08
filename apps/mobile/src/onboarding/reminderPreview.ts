import { appointmentReminderContent } from "@/agenda/reminderText";
import { weeklySummaryMessage } from "@/lib/weeklySummaryLogic";
import { monthlyReportMessage, nextMonthlyReportTrigger } from "@/lib/monthlyReportReminderLogic";
import type { NotificationPermissionState } from "@/lib/notifications";
import { firstActionDate, type FirstActionDraft } from "@/onboarding/firstAction";
import { LOCALE, t } from "@/i18n";

export type ReminderPreview = {
  kind: "care" | "weekly" | "monthly";
  title: string;
  body: string;
  /** Quand elle arrive (« la veille à 9 h », « dimanche à 19 h »…). */
  when: string;
};

/**
 * Écran « Je te préviens ? » de l'onboarding (1.4.0) : la demande de
 * notification montre, au nom du cheval, les rappels que l'app enverra
 * VRAIMENT, avec leur vrai texte (mêmes fonctions que la programmation) :
 * le soin noté juste avant (la veille à 9 h), le dimanche 19 h
 * (`weeklySummaryMessage`) et le bilan du 1er du mois. Jamais d'exemple
 * inventé ni de promesse commerciale. Pur, testé.
 */
export function reminderPreviews({
  horseName,
  firstAction,
  careLabel,
  now,
}: {
  horseName: string;
  firstAction: FirstActionDraft | null;
  /** Libellé du soin noté (APPT_META), fourni par l'écran. */
  careLabel: string | null;
  now: Date;
}): ReminderPreview[] {
  const list: ReminderPreview[] = [];
  const careDate = firstAction?.kind === "care" ? firstActionDate(firstAction, now) : null;
  if (firstAction?.kind === "care" && careDate) {
    const content = appointmentReminderContent(careLabel ?? firstAction.careType, careDate, "", "", horseName);
    // Même règle que la programmation (useFinishOnboarding) : la veille à
    // 9 h, ou le jour même à 8 h si la veille est déjà passée.
    const dayBefore = new Date(careDate.getFullYear(), careDate.getMonth(), careDate.getDate() - 1, 9, 0);
    list.push({ kind: "care", ...content, when: dayBefore.getTime() > now.getTime() ? t("La veille à 9 h") : t("Le jour même à 8 h") });
  }
  list.push({ kind: "weekly", ...weeklySummaryMessage(horseName, 0), when: t("Dimanche à 19 h") });
  const trigger = nextMonthlyReportTrigger(now);
  list.push({
    kind: "monthly",
    ...monthlyReportMessage(trigger, horseName),
    // Toujours le 1er du mois (« Le 1 janvier » se lisait mal).
    when: t("Le 1er {month} à 10 h", { month: trigger.toLocaleDateString(LOCALE, { month: "long" }) }),
  });
  return list;
}

/** L'écran ne s'affiche que si iOS n'a encore jamais posé la question :
 * déjà autorisé, rien à demander ; déjà refusé, iOS ne la reposera pas. */
export function shouldAskReminders(state: NotificationPermissionState): boolean {
  return state === "undetermined";
}
