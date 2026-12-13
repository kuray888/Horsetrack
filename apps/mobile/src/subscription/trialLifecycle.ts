import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { withKeyLock } from "@/lib/keyLock";
import { safeJsonParse } from "@/lib/safeJsonParse";
import { cancelReminder, getNotificationStatus, scheduleReminder } from "@/lib/notifications";
import { cancelEmailReminder, scheduleEmailReminder } from "@/lib/emailReminders";
import { getSubscriptionPackage, storePriceString } from "@/lib/revenuecat";
import { track } from "@/lib/analytics";
import { computeIsActiveOrTrialing, type Persisted } from "./logic";
import { formatDayMonth, trialReminderDate } from "./paywallLogic";
import { nudgeDateAt } from "./trialNudgeLogic";
import { t } from "@/i18n";

/**
 * Tient la promesse du paywall (« on te prévient avant la fin de l'essai ») et
 * accompagne l'essai :
 * - rappel de fin d'essai 2 jours avant (la veille si l'essai est plus court),
 *   par notification si elle est autorisée, sinon par email (cf.
 *   /api/email-reminders, ouvert aux comptes en essai) ;
 * - relances d'activation à J+1, J+3 et J+5 (18 h) tant qu'aucune fonction Premium n'a servi
 *   (cf. markPremiumActivated), notification uniquement ;
 * - tout est annulé dès que le compte n'est plus en essai (achat confirmé,
 *   expiration, déconnexion, changement de compte).
 *
 * Idempotent : `syncTrialLifecycle` peut être appelé à chaque changement
 * d'état et à chaque retour au premier plan. Un email refusé par le serveur
 * (webhook RevenueCat pas encore arrivé) est retenté à l'appel suivant.
 */

const KEY = "trial_lifecycle_v1";
const MAX_EMAIL_ATTEMPTS = 5;

type Stored = {
  trialEndsAt: string;
  /** Première fois que cet essai a été vu sur cet appareil ≈ début d'essai. */
  firstSeenAt: string;
  endPushId: string | null;
  emailId: string | null;
  /** Tentatives d'email refusées (webhook pas encore arrivé, essai résilié
   * côté serveur…) : plafonnées pour ne pas rappeler l'API à chaque retour
   * au premier plan pendant tout l'essai. */
  emailAttempts?: number;
  nudgeId: string | null;
  /** Relances J+1 et J+5 (absentes des essais commencés avant 1.4.0). */
  nudge1Id?: string | null;
  nudge5Id?: string | null;
  activated: boolean;
};

const CANCEL_WHERE = Platform.OS === "ios" ? t("Réglages > Abonnements") : t("Google Play > Abonnements");

async function read(): Promise<Stored | null> {
  const raw = await SecureStore.getItemAsync(KEY);
  return raw ? safeJsonParse<Stored | null>(raw, null) : null;
}

async function write(s: Stored | null): Promise<void> {
  if (s) await SecureStore.setItemAsync(KEY, JSON.stringify(s));
  else await SecureStore.deleteItemAsync(KEY);
}

async function cancelAll(s: Stored): Promise<void> {
  await Promise.all([cancelReminder(s.endPushId), cancelReminder(s.nudgeId), cancelReminder(s.nudge1Id ?? null), cancelReminder(s.nudge5Id ?? null), cancelEmailReminder(s.emailId)]);
}

async function endReminderText(state: Persisted, end: Date): Promise<{ title: string; body: string }> {
  const day = formatDayMonth(end);
  // Essai par code promo (cf. store.redeemPromoCode) : aucun abonnement
  // store derrière, donc aucun prélèvement à annoncer.
  if (state.billingPeriod === null) {
    return {
      title: t("Ton essai Premium offert se termine le {day}", { day: day }),
      body: t("Pour garder tous tes chevaux, rappels et documents, passe à Premium depuis ton profil. Sinon, tu repasses en version gratuite et tes données restent conservées."),
    };
  }
  const period = state.billingPeriod;
  const pkg = await getSubscriptionPackage(period).catch(() => null);
  // Prix du store uniquement : sans lui, on n'annonce aucun montant plutôt
  // qu'un prix écrit en dur qui pourrait différer de celui facturé.
  const priceNote = pkg ? t(" ({storePriceString} par {v})", { storePriceString: storePriceString(pkg, period), v: period === "ANNUAL" ? t("an") : t("mois") }) : "";
  return {
    title: t("Ton essai Premium se termine le {day}", { day: day }),
    body: t("Sans action de ta part, l'abonnement démarre ce jour-là{priceNote}. Pour l'arrêter : {CANCEL_WHERE}. Si tu l'as déjà résilié, rien ne sera prélevé.", { priceNote: priceNote, CANCEL_WHERE: CANCEL_WHERE }),
  };
}

async function scheduleMissing(state: Persisted, s: Stored): Promise<Stored> {
  const now = new Date();
  const end = new Date(s.trialEndsAt);
  const remindAt = trialReminderDate(end, now);
  const pushAllowed = await getNotificationStatus().catch(() => false);
  const next = { ...s };

  if (remindAt && !next.endPushId) {
    const { title, body } = await endReminderText(state, end);
    if (pushAllowed) {
      next.endPushId = await scheduleReminder(title, body, remindAt).catch(() => null);
      if (next.endPushId) {
        // La notification remplace l'email de repli éventuellement programmé
        // avant l'autorisation (cf. écran de bienvenue Premium).
        await cancelEmailReminder(next.emailId);
        next.emailId = null;
        track("trial_reminder_scheduled", { channel: "push", promo: state.billingPeriod === null });
      }
    } else if (!next.emailId && (next.emailAttempts ?? 0) < MAX_EMAIL_ATTEMPTS) {
      next.emailAttempts = (next.emailAttempts ?? 0) + 1;
      next.emailId = await scheduleEmailReminder(remindAt, title, body);
      if (next.emailId) track("trial_reminder_scheduled", { channel: "email", promo: state.billingPeriod === null });
    }
  }

  if (!next.activated && pushAllowed) {
    const first = new Date(next.firstSeenAt);
    const ends = new Date(next.trialEndsAt);
    const nudges = [
      {
        day: 1 as const,
        key: "nudge1Id" as const,
        title: t("Premium : ta première séance pas à pas"),
        body: t("Gin te guide exercice par exercice. Ouvre l'onglet Coach et lance la séance du jour."),
      },
      {
        day: 3 as const,
        key: "nudgeId" as const,
        title: t("Premium : ton premier rappel santé"),
        body: t("Ajoute un rappel à ton prochain rendez-vous véto ou maréchal : Horsetrack te préviendra à temps."),
      },
      {
        day: 5 as const,
        key: "nudge5Id" as const,
        title: t("Premium : sa semaine de séances"),
        body: t("Regarde la semaine préparée pour ton cheval et note une séance : tu verras sa progression."),
      },
    ];
    for (const n of nudges) {
      if (next[n.key]) continue;
      const at = nudgeDateAt(first, n.day, now, ends);
      if (at) next[n.key] = await scheduleReminder(n.title, n.body, at).catch(() => null);
    }
  }
  return next;
}

export async function syncTrialLifecycle(state: Persisted): Promise<void> {
  try {
    await withKeyLock(KEY, async () => {
      const stored = await read();
      const trialing = state.status === "trialing" && !!state.trialEndsAt && computeIsActiveOrTrialing(state);

      if (!trialing) {
        if (stored) {
          await cancelAll(stored);
          await write(null);
        }
        return;
      }

      let current = stored;
      if (!current || current.trialEndsAt !== state.trialEndsAt) {
        if (current) await cancelAll(current);
        current = {
          trialEndsAt: state.trialEndsAt!,
          firstSeenAt: new Date().toISOString(),
          endPushId: null,
          emailId: null,
          nudgeId: null,
          activated: current?.activated ?? false,
        };
      }
      await write(await scheduleMissing(state, current));
    });
  } catch (e) {
    console.warn("[trialLifecycle] synchronisation échouée", e);
  }
}

/** Une fonction Premium a servi (rappel, document, 2ᵉ cheval, partage) : la
 * relance d'activation n'a plus lieu d'être. Best-effort, fire-and-forget. */
export function markPremiumActivated(): void {
  withKeyLock(KEY, async () => {
    const stored = await read();
    if (!stored || stored.activated) return;
    await Promise.all([stored.nudgeId, stored.nudge1Id ?? null, stored.nudge5Id ?? null].map((id) => cancelReminder(id)));
    await write({ ...stored, activated: true, nudgeId: null, nudge1Id: null, nudge5Id: null });
  }).catch(() => {});
}
