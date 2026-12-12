import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { runNativeInteraction } from "@/lib/nativeInteraction";
import { WEEKLY_SUMMARY_URL } from "@/lib/notificationLinks";
import { MORNING_CHECKIN_HOUR, morningCheckInContent } from "@/today/morningCheckIn";
import { weeklySummaryMessage, weeklySummaryUrl, type BlockWeek, type WeekHighlight } from "@/lib/weeklySummaryLogic";
import { comebackMessage, comebackTriggers } from "@/lib/comebackReminderLogic";
import { monthlyReportMessage, monthlyReportUrl, nextMonthlyReportTrigger } from "@/lib/monthlyReportReminderLogic";
import { wrappedReminderMessage, wrappedReminderTrigger, wrappedSeasonYear, wrappedUrl } from "@/review/wrappedReminderLogic";
import { t } from "@/i18n";

const WEEKLY_SUMMARY_KEY = "weekly_summary_notif_v1";
const COMEBACK_KEY = "comeback_notif_v1";
const MONTHLY_REPORT_KEY = "monthly_report_notif_v1";
const WRAPPED_KEY = "wrapped_notif_v1";
const RUG_KEY = "rug_notif_v1";
const CHECKLIST_KEY = "competition_checklist_notif_v1";
const MORNING_KEY = "morning_checkin_notif_v1";
const GUIDED_KEY = "guided_steps_notif_v1";

export type ReminderOption = "none" | "1h" | "1d" | "1w";

const REMINDER_OFFSET_MS: Record<Exclude<ReminderOption, "none">, number> = {
  "1h": 60 * 60 * 1000,
  "1d": 24 * 60 * 60 * 1000,
  "1w": 7 * 24 * 60 * 60 * 1000,
};

/** Horaire par défaut si le texte libre (ex "14h30") ne se parse pas. */
function parseTime(time: string): { hour: number; minute: number } {
  const match = time.match(/(\d{1,2})\s*h\s*(\d{1,2})?/i);
  if (!match) return { hour: 9, minute: 0 };
  return {
    hour: Math.min(23, parseInt(match[1], 10)),
    minute: match[2] ? Math.min(59, parseInt(match[2], 10)) : 0,
  };
}

/** Date de déclenchement du rappel, ou null si "Aucun" ou si déjà passé. */
export function computeReminderTrigger(date: Date, time: string, reminder: ReminderOption): Date | null {
  if (reminder === "none") return null;
  const { hour, minute } = parseTime(time);
  const apptDateTime = new Date(date);
  apptDateTime.setHours(hour, minute, 0, 0);
  const trigger = new Date(apptDateTime.getTime() - REMINDER_OFFSET_MS[reminder]);
  return trigger.getTime() > Date.now() ? trigger : null;
}

export async function ensureNotificationPermission(): Promise<boolean> {
  // Le canal AVANT la demande de permission, et pas seulement avant l'envoi :
  // sur Android 13+, la permission POST_NOTIFICATIONS se demande au nom des
  // canaux déjà déclarés. Sans canal existant, la demande porte sur une app
  // qui n'annonce aucune notification, et l'écran système des notifications
  // de l'app s'ouvre vide. Créer le canal ici couvre tous les appelants —
  // le réglage du Profil et l'invite de l'écran Accueil, pas seulement
  // `scheduleReminder` plus bas.
  await ensureAndroidChannel();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  // `runNativeInteraction` : la boîte de dialogue de permission Android met
  // notre activité en pause, ce qui rejouerait le verrou biométrique au retour
  // (cf. lib/nativeInteraction.ts). Sans effet sur iOS.
  const requested = await runNativeInteraction(() => Notifications.requestPermissionsAsync());
  return requested.granted;
}

/** Lit l'état actuel de la permission sans en redemander une (pour affichage seul). */
export async function getNotificationStatus(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  return current.granted;
}

/** État détaillé, sans rien demander :
 * - "granted" : autorisées ;
 * - "undetermined" : jamais demandé — la demande système peut encore
 *   s'afficher, à déclencher sur une action de l'utilisateur, avec une raison ;
 * - "denied" : refusées — l'OS ne réaffichera plus sa demande, seuls les
 *   réglages du téléphone peuvent les réactiver. */
export type NotificationPermissionState = "granted" | "undetermined" | "denied";

export async function getNotificationPermissionState(): Promise<NotificationPermissionState> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return "granted";
  return current.canAskAgain ? "undetermined" : "denied";
}

/** Identifiant du canal Android de tous les rappels de l'app. Doit être passé
 * explicitement à chaque notification programmée (cf. `scheduleReminder`) :
 * sans lui, expo-notifications range la notification dans son canal de
 * repli « Miscellaneous » (cf. BaseNotificationBuilder.FALLBACK_CHANNEL_ID),
 * et le canal « Rappels » créé ici ne sert jamais — l'utilisateur qui règle
 * ses notifications depuis Android agit alors sur un canal vide. */
const CHANNEL_ID = "default";

async function ensureAndroidChannel() {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: t("Rappels"),
    importance: Notifications.AndroidImportance.HIGH,
  });
}

/** Nombre de rappels locaux déjà programmés et pas encore déclenchés.
 *
 * Sert à prévenir avant d'en créer une fournée de plus (cf.
 * lib/notificationBudget.ts) : iOS n'en garde que 64 et jette le reste sans
 * rien dire. Retourne 0 si la liste est illisible — mieux vaut ne pas
 * avertir que bloquer une création sur une lecture ratée. */
export async function pendingReminderCount(): Promise<number> {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    return scheduled.length;
  } catch (e) {
    console.warn("[notifications] lecture des rappels programmés échouée", e);
    return 0;
  }
}

/** Programme un rappel local ; retourne l'id (à conserver pour pouvoir l'annuler), ou null si non programmé. */
export async function scheduleReminder(
  title: string,
  body: string,
  trigger: Date,
  /** Écran à ouvrir quand on touche la notification (cf.
   * lib/notificationLinks.ts et components/NotificationRouter.tsx). */
  url?: string
): Promise<string | null> {
  // Un rappel dans le passé (date mal saisie, fuseau, heure d'été) est refusé
  // par iOS avec une erreur : on ne programme rien plutôt que de faire échouer
  // l'enregistrement du rendez-vous qui l'accompagne.
  if (!(trigger.getTime() > Date.now())) return null;
  const granted = await ensureNotificationPermission();
  if (!granted) return null;
  try {
    await ensureAndroidChannel();
    return await Notifications.scheduleNotificationAsync({
      content: { title, body, data: url ? { url } : {} },
      // `channelId` est ignoré sur iOS (cf. les types d'expo-notifications) et
      // décisif sur Android : cf. le commentaire de CHANNEL_ID plus haut.
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: trigger, channelId: CHANNEL_ID },
    });
  } catch (e) {
    console.warn("[notifications] programmation du rappel échouée", e);
    return null;
  }
}

/** Best-effort, comme cancelEmailReminder (cf. lib/emailReminders.ts) : appelé
 * en fire-and-forget (sans await) depuis plusieurs endroits (édition/
 * suppression de rendez-vous, cf. agenda/store.tsx et useAppointmentForm.ts)
 * — un id devenu invalide (notification déjà déclenchée/annulée par l'OS,
 * permission révoquée) ne doit jamais devenir un rejet de promesse non
 * intercepté, qui plante silencieusement l'app (cf. audit crash du
 * 2026-09-05, rendez-vous santé). */
export async function cancelReminder(id: string | null | undefined): Promise<void> {
  if (!id) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(id);
  } catch {
    // ignoré : voir commentaire ci-dessus.
  }
}

/** Prochain dimanche à 19h00 — ou ce dimanche si on est avant 19h. */
function nextSunday19h(): Date {
  const now = new Date();
  const day = now.getDay(); // 0 = dimanche
  const daysUntil = day === 0 ? (now.getHours() < 19 ? 0 : 7) : 7 - day;
  const target = new Date(now);
  target.setDate(now.getDate() + daysUntil);
  target.setHours(19, 0, 0, 0);
  return target;
}

/** Lundi de la semaine courante (pour la clé de déduplication). */
function currentWeekStart(): string {
  const now = new Date();
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  monday.setHours(0, 0, 0, 0);
  return monday.toISOString();
}

/**
 * Programme le bilan hebdomadaire du dimanche soir.
 *
 * Reprogrammé dès que les jours actifs de la semaine changent : le texte d'une
 * notification locale est figé au moment où on la programme. L'ancienne
 * version ne la programmait qu'une fois par semaine, avec les chiffres du
 * premier affichage de l'Accueil — le dimanche, on lisait « 0/4 séances »
 * même après une semaine complète.
 *
 * Ne DEMANDE jamais la permission : appelée au montage de l'Accueil, elle
 * déclenchait la demande système dès la première ouverture de l'app, sans
 * explication (un refus y est quasi définitif). La demande se fait désormais
 * sur action de l'utilisateur, avec sa raison (carte de l'Accueil, écran de
 * bienvenue Premium, création d'un rappel).
 */
/** Best-effort de bout en bout (cf. cancelReminder ci-dessus et audit crash
 * SecureStore du 2026-09-08) : appelée en fire-and-forget sans catch depuis
 * (tabs)/today.tsx à chaque affichage de l'écran, une exception ici ne doit
 * jamais devenir un rejet de promesse non intercepté. */
export async function scheduleWeeklySummary(
  horseId: string,
  horseName: string,
  activeDays: number,
  highlight: WeekHighlight | null = null,
  block: (BlockWeek & { id: string }) | null = null
): Promise<void> {
  try {
    if (!(await getNotificationStatus())) return;

    const weekStart = currentWeekStart();
    const blockKey = block ? `${block.id}:${block.week}:${block.phase}` : "";

    // Déjà programmée pour cette semaine avec ce même texte : rien à faire.
    const raw = await SecureStore.getItemAsync(WEEKLY_SUMMARY_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as { id: string; weekStart: string; activeDays?: number; horseId?: string; horseName?: string; highlight?: string; block?: string };
      const highlightKey = highlight ? `${highlight.label}:${highlight.count}` : "";
      if (saved.weekStart === weekStart && saved.activeDays === activeDays && saved.horseId === horseId && saved.horseName === horseName && (saved.highlight ?? "") === highlightKey && (saved.block ?? "") === blockKey) {
        return;
      }
      await cancelReminder(saved.id);
    }

    // 1.4.0 : elle invite à planifier la semaine qui vient (cf.
    // lib/weeklySummaryLogic.ts), sans pourcentage ni reproche.
    // Bloc de programme en cours : elle annonce sa semaine qui vient et l'ouvre.
    const { title, body } = weeklySummaryMessage(horseName, activeDays, highlight, block);
    const url = block ? `/program?block=${encodeURIComponent(block.id)}` : weeklySummaryUrl(horseId);
    const id = await scheduleReminder(title, body, nextSunday19h(), url);

    if (id) {
      await SecureStore.setItemAsync(WEEKLY_SUMMARY_KEY, JSON.stringify({ id, weekStart, activeDays, horseId, horseName, highlight: highlight ? `${highlight.label}:${highlight.count}` : "", block: blockKey }));
    }
  } catch {
    // Best-effort : voir commentaire ci-dessus.
  }
}

/** Annule TOUS les rappels programmés sur cet appareil (rendez-vous,
 * échéances de soin, bilan du dimanche). Réservé aux moments où les données
 * locales changent de propriétaire (suppression du compte, connexion à un
 * autre compte) : sans ça, les rappels de l'ancien compte continuaient de
 * sonner, y compris pour un compte supprimé. Best-effort. */
export async function cancelAllReminders(): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    await SecureStore.deleteItemAsync(WEEKLY_SUMMARY_KEY);
    await SecureStore.deleteItemAsync(COMEBACK_KEY);
    await SecureStore.deleteItemAsync(MONTHLY_REPORT_KEY);
    // Sans ça, le suivi du Wrapped de l'ancien compte restait : le suivant ne
    // recevait jamais sa notification de l'année.
    await SecureStore.deleteItemAsync(WRAPPED_KEY);
  } catch {
    // Best-effort : voir cancelReminder ci-dessus.
  }
}

/** Relance d'inactivité (cf. lib/comebackReminderLogic.ts) : annule les
 * relances en attente et en reprogramme deux à partir de maintenant. À
 * appeler à chaque retour dans l'app — elles ne partent donc que si le
 * cavalier ne revient pas. Seulement si les notifications sont déjà
 * autorisées : jamais de demande de permission ici. Best-effort. */
export async function scheduleComebackReminders(horseName: string): Promise<void> {
  try {
    await cancelComebackReminders();
    if (!(await getNotificationStatus())) return;
    const ids: string[] = [];
    const triggers = comebackTriggers(new Date());
    for (let i = 0; i < triggers.length; i++) {
      const { title, body } = comebackMessage(i, horseName);
      const id = await scheduleReminder(title, body, triggers[i], WEEKLY_SUMMARY_URL);
      if (id) ids.push(id);
    }
    if (ids.length) await SecureStore.setItemAsync(COMEBACK_KEY, JSON.stringify(ids));
  } catch {
    // Best-effort : voir cancelReminder ci-dessus.
  }
}

export async function cancelComebackReminders(): Promise<void> {
  try {
    const raw = await SecureStore.getItemAsync(COMEBACK_KEY);
    if (!raw) return;
    const ids = JSON.parse(raw) as string[];
    await Promise.all(ids.map((id) => cancelReminder(id)));
    await SecureStore.deleteItemAsync(COMEBACK_KEY);
  } catch {
    // Best-effort : voir cancelReminder ci-dessus.
  }
}

/** Annule le bilan hebdomadaire (suppression de compte, déconnexion…). */
export async function cancelWeeklySummary(): Promise<void> {
  try {
    const raw = await SecureStore.getItemAsync(WEEKLY_SUMMARY_KEY);
    if (!raw) return;
    const { id } = JSON.parse(raw) as { id: string };
    await cancelReminder(id);
    await SecureStore.deleteItemAsync(WEEKLY_SUMMARY_KEY);
  } catch {
    // Best-effort : voir cancelReminder ci-dessus.
  }
}

/**
 * Rappel de séance (cf. sessions/SessionReminders.tsx) : porte la catégorie
 * qui affiche « C'est fait » et « Reporter à demain » sous la notification.
 *
 * Ne DEMANDE jamais la permission, contrairement à scheduleReminder : ces
 * rappels se programment d'eux-mêmes à chaque changement de séance, et une
 * demande système surgirait alors sans que l'utilisateur ait rien demandé.
 * L'appelant vérifie d'abord que les notifications sont autorisées.
 */
export async function scheduleSessionReminderNotification(reminder: {
  sessionId: string;
  title: string;
  body: string;
  trigger: Date;
  category: string;
  url: string;
}): Promise<string | null> {
  try {
    await ensureAndroidChannel();
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: reminder.title,
        body: reminder.body,
        categoryIdentifier: reminder.category,
        data: { url: reminder.url, sessionId: reminder.sessionId },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: reminder.trigger, channelId: CHANNEL_ID },
    });
  } catch {
    return null;
  }
}

/** Déconnexion : le bilan du mois et la notification du Wrapped citent le nom
 * du cheval, ils ne doivent pas partir une fois déconnecté (ils se
 * reprogramment à la reconnexion, à l'ouverture de l'Accueil). */
export async function cancelReportReminders(): Promise<void> {
  try {
    for (const key of [MONTHLY_REPORT_KEY, WRAPPED_KEY]) {
      const raw = await SecureStore.getItemAsync(key);
      if (raw) {
        const saved = JSON.parse(raw) as { id?: string | null };
        if (saved.id) await cancelReminder(saved.id);
      }
      await SecureStore.deleteItemAsync(key);
    }
  } catch {
    // Best-effort : voir cancelReminder ci-dessus.
  }
}

/** Bilan du mois, le 1er à 10 h (cf. lib/monthlyReportReminderLogic.ts).
 * Reprogrammé seulement si le mois ou le cheval change ; jamais de demande
 * de permission ici. Best-effort. */
export async function scheduleMonthlyReportReminder(horseId: string, horseName: string): Promise<void> {
  try {
    if (!(await getNotificationStatus())) return;
    const trigger = nextMonthlyReportTrigger(new Date());
    const raw = await SecureStore.getItemAsync(MONTHLY_REPORT_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as { id: string; at: string; horseId: string; horseName: string };
      if (saved.at === trigger.toISOString() && saved.horseId === horseId && saved.horseName === horseName) return;
      await cancelReminder(saved.id);
    }
    const { title, body } = monthlyReportMessage(trigger, horseName);
    const id = await scheduleReminder(title, body, trigger, monthlyReportUrl(horseId));
    if (id) {
      await SecureStore.setItemAsync(MONTHLY_REPORT_KEY, JSON.stringify({ id, at: trigger.toISOString(), horseId, horseName }));
    }
  } catch {
    // Best-effort : voir cancelReminder ci-dessus.
  }
}

type WrappedNotifState = { year: number; id: string | null; at: string | null; opened: boolean };

/**
 * « Ton année avec {cheval} est prête » : une fois par an au plus (cf.
 * review/wrappedReminderLogic.ts), seulement si les notifications sont déjà
 * autorisées, jamais si le Wrapped de l'année a déjà été ouvert.
 */
export async function scheduleWrappedReminder(horseId: string, horseName: string): Promise<void> {
  try {
    if (!(await getNotificationStatus())) return;
    const now = new Date();
    const year = wrappedSeasonYear(now);
    const raw = await SecureStore.getItemAsync(WRAPPED_KEY);
    const saved = raw ? (JSON.parse(raw) as WrappedNotifState) : null;
    if (saved && saved.year === year && (saved.opened || saved.id)) return;
    const trigger = wrappedReminderTrigger(now);
    if (!trigger) return;
    const { title, body } = wrappedReminderMessage(year, horseName);
    const id = await scheduleReminder(title, body, trigger, wrappedUrl(horseId, year));
    if (id) await SecureStore.setItemAsync(WRAPPED_KEY, JSON.stringify({ year, id, at: trigger.toISOString(), opened: false }));
  } catch {
    // Best-effort.
  }
}

/** Le Wrapped de l'année a été ouvert : la notification n'a plus lieu d'être. */
export async function markWrappedOpened(year: number): Promise<void> {
  try {
    const raw = await SecureStore.getItemAsync(WRAPPED_KEY);
    const saved = raw ? (JSON.parse(raw) as WrappedNotifState) : null;
    if (saved?.year === year && saved.opened) return;
    if (saved?.year === year && saved.id && saved.at && new Date(saved.at).getTime() > Date.now()) await cancelReminder(saved.id);
    await SecureStore.setItemAsync(WRAPPED_KEY, JSON.stringify({ year, id: null, at: null, opened: true }));
  } catch {
    // Best-effort.
  }
}

/** Rappels de couverture (weather/rugReminder.ts) : remplacent ceux déjà
 * programmés à chaque ouverture de l'app, seulement si les notifications sont
 * déjà autorisées (jamais de demande ici). Liste vide = tout annuler. */
export async function scheduleRugReminders(reminders: readonly { at: Date; title: string; body: string }[]): Promise<void> {
  try {
    const raw = await SecureStore.getItemAsync(RUG_KEY);
    const saved = raw ? (JSON.parse(raw) as { ids: string[]; key: string }) : null;
    const key = reminders.map((r) => `${r.at.toISOString()}|${r.body}`).join(";");
    if (saved && saved.key === key) return;
    for (const id of saved?.ids ?? []) await cancelReminder(id);
    if (reminders.length === 0 || !(await getNotificationStatus())) {
      await SecureStore.setItemAsync(RUG_KEY, JSON.stringify({ ids: [], key: "" }));
      return;
    }
    const ids: string[] = [];
    for (const r of reminders) {
      const id = await scheduleReminder(r.title, r.body, r.at);
      if (id) ids.push(id);
    }
    await SecureStore.setItemAsync(RUG_KEY, JSON.stringify({ ids, key }));
  } catch {
    // Best-effort, comme les autres rappels.
  }
}

type ChecklistNotifs = Record<string, string[]>;

async function readChecklistNotifs(): Promise<ChecklistNotifs> {
  try {
    const raw = await SecureStore.getItemAsync(CHECKLIST_KEY);
    return raw ? (JSON.parse(raw) as ChecklistNotifs) : {};
  } catch {
    return {};
  }
}

/** Rappels de la check-list d'un concours (coach/program.ts), demandés par
 * le cavalier : la demande d'autorisation a donc son contexte. `key` : un
 * concours d'un cheval. Renvoie le nombre de rappels programmés. */
export async function scheduleChecklistReminders(key: string, reminders: readonly { at: Date; title: string; body: string }[]): Promise<number> {
  const all = await readChecklistNotifs();
  for (const id of all[key] ?? []) await cancelReminder(id);
  const ids: string[] = [];
  for (const r of reminders) {
    const id = await scheduleReminder(r.title, r.body, r.at);
    if (id) ids.push(id);
  }
  all[key] = ids;
  await SecureStore.setItemAsync(CHECKLIST_KEY, JSON.stringify(all)).catch(() => {});
  return ids.length;
}

export async function cancelChecklistReminders(key: string): Promise<void> {
  const all = await readChecklistNotifs();
  for (const id of all[key] ?? []) await cancelReminder(id);
  delete all[key];
  await SecureStore.setItemAsync(CHECKLIST_KEY, JSON.stringify(all)).catch(() => {});
}

export async function hasChecklistReminders(key: string): Promise<boolean> {
  return ((await readChecklistNotifs())[key] ?? []).length > 0;
}

/** Rappel du matin (today/morningCheckIn.ts) : une notification quotidienne
 * à 8 h, remplacée si le cheval change, annulée avec `null`. Jamais de
 * demande d'autorisation ici. */
export async function scheduleMorningCheckIn(horseName: string | null): Promise<void> {
  try {
    const raw = await SecureStore.getItemAsync(MORNING_KEY);
    const saved = raw ? (JSON.parse(raw) as { id: string; name: string }) : null;
    if (saved && horseName !== null && saved.name === horseName) return;
    if (saved) await cancelReminder(saved.id);
    if (horseName === null || !(await getNotificationStatus())) {
      await SecureStore.deleteItemAsync(MORNING_KEY);
      return;
    }
    await ensureAndroidChannel();
    const { title, body } = morningCheckInContent(horseName);
    const id = await Notifications.scheduleNotificationAsync({
      content: { title, body, data: { url: "/(tabs)/today" } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: MORNING_CHECKIN_HOUR, minute: 0, channelId: CHANNEL_ID },
    });
    await SecureStore.setItemAsync(MORNING_KEY, JSON.stringify({ id, name: horseName }));
  } catch {
    // Best-effort, comme les autres rappels.
  }
}

/** Déconnexion : tous les rappels de la check-list des concours. */
export async function cancelAllChecklistReminders(): Promise<void> {
  const all = await readChecklistNotifs();
  for (const ids of Object.values(all)) for (const id of ids) await cancelReminder(id);
  await SecureStore.deleteItemAsync(CHECKLIST_KEY).catch(() => {});
}

/** Séance guidée en arrière-plan sans la voix (coach/guidedRunner.ts) : une
 * notification à chaque changement d'étape, seulement si les notifications
 * sont déjà autorisées (jamais de demande ici). Annulées au retour dans l'app.
 * Pas une relance : elles suivent la séance que le cavalier a lancée. */
export async function scheduleGuidedStepNotifications(items: readonly { at: Date; title: string; body: string }[]): Promise<void> {
  try {
    await cancelGuidedStepNotifications();
    if (items.length === 0 || !(await getNotificationStatus())) return;
    const ids: string[] = [];
    for (const r of items) {
      const id = await scheduleReminder(r.title, r.body, r.at);
      if (id) ids.push(id);
    }
    await SecureStore.setItemAsync(GUIDED_KEY, JSON.stringify(ids));
  } catch {
    // Best-effort : la séance continue à l'écran.
  }
}

export async function cancelGuidedStepNotifications(): Promise<void> {
  try {
    const raw = await SecureStore.getItemAsync(GUIDED_KEY);
    for (const id of raw ? (JSON.parse(raw) as string[]) : []) await cancelReminder(id);
    await SecureStore.deleteItemAsync(GUIDED_KEY);
  } catch {
    // idem
  }
}
