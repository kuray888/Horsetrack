import { cancelAllChecklistReminders, scheduleMorningCheckIn, scheduleRugReminders } from "@/lib/notifications";
import { setMorningCheckInEnabled } from "@/today/morningCheckInStore";
import { setRugRemindersEnabled } from "@/weather/rugReminderStore";

/**
 * Déconnexion ou changement de compte (1.4.0) : les rappels propres à un
 * compte s'arrêtent et leurs réglages repartent éteints. Sinon le rappel du
 * matin continuerait d'appeler par son nom le cheval de l'ancien compte.
 */
export async function cancelAccountReminders(): Promise<void> {
  setMorningCheckInEnabled(false);
  setRugRemindersEnabled(false);
  await Promise.all([scheduleMorningCheckIn(null), scheduleRugReminders([]), cancelAllChecklistReminders()]).catch(() => {});
}
