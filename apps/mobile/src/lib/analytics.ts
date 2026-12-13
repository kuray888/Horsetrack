import { AppState, Platform } from "react-native";
import Constants from "expo-constants";
import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { supabase } from "@/lib/supabase";
import { nextAnalyticsSession, resolveBuildChannel, uuidv7, type AnalyticsSession } from "@/lib/analyticsContext";

/**
 * Analytics produit first-party (entonnoir onboarding → paywall → essai →
 * abonnement), envoyées à PostHog par son API HTTP `/batch/` — volontairement
 * sans SDK : aucune dépendance native (donc aucun rebuild), aucun identifiant
 * publicitaire (pas d'IDFA, pas de demande ATT), aucune donnée personnelle
 * dans les propriétés (jamais d'email ni de nom de cheval).
 *
 * Inactif tant que `EXPO_PUBLIC_POSTHOG_KEY` n'est pas renseignée : `track()`
 * ne fait alors rien (log console en dev seulement). Hôte par défaut : région
 * UE de PostHog (`EXPO_PUBLIC_POSTHOG_HOST` pour en changer).
 *
 * Best-effort de bout en bout : aucune fonction exportée ne rejette ni ne
 * bloque l'UI — un événement perdu vaut mieux qu'un écran planté.
 */

const API_KEY = process.env.EXPO_PUBLIC_POSTHOG_KEY;
const HOST = (process.env.EXPO_PUBLIC_POSTHOG_HOST || "https://eu.i.posthog.com").replace(/\/$/, "");
const ANON_ID_KEY = "analytics_anon_id_v1";
const FLUSH_INTERVAL_MS = 10_000;
const FLUSH_AT = 20;

export type AnalyticsEvent =
  // Onboarding
  | "onboarding_step_viewed"
  | "onboarding_completed"
  | "onboarding_path_chosen"
  /** « Comment as-tu connu Horsetrack ? » (onboarding/acquisition.ts). */
  | "acquisition_source_chosen"
  /** Premier soin ou première séance choisi à l'onboarding (cf.
   * (onboarding)/first-action.tsx), puis réellement créé à la fin. */
  /** Besoins cochés à l'onboarding (identifiants seulement, cf.
   * onboarding/needs.ts), ou question passée. */
  | "onboarding_needs_chosen"
  | "onboarding_first_action_saved"
  | "onboarding_first_action_skipped"
  | "onboarding_first_action_created"
  /** Écran « Je te préviens ? » (aperçu des rappels), réponse à la demande
   * de notification (cf. (onboarding)/reminders.tsx). */
  | "onboarding_reminders_answered"
  /** Conseil du jour ouvert (détail et source), par identifiant et thème. */
  | "daily_tip_opened"
  /** Page Urgence ouverte (gratuite, sans connexion), et appel lancé
   * (`who` : vet ou 112). */
  | "emergency_opened"
  | "emergency_call"
  /** Vétérinaire choisi dans les contacts de l'iPhone (page Urgence). */
  | "emergency_vet_picked"
  /** « Comment va … aujourd'hui ? » répondu (état seulement). */
  | "daily_checkin"
  /** Semaine préparée modifiée : séance déplacée ou exercice remplacé. */
  | "coach_week_edited"
  | "coach_tab_action"
  | "emergency_shortcut"
  | "rug_reminders_toggled"
  | "competition_checklist_reminders"
  | "coach_grounds_changed"
  | "coach_disciplines_changed"
  | "first_name_set"
  | "onboarding_voice_toggled"
  | "emergency_sheet_shared"
  | "morning_checkin_toggled"
  | "feedback_card"
  | "work_pause_saved"
  | "coach_program_viewed"
  | "coach_program_opened"
  | "coach_program_planned"
  | "onboarding_horse_pause"
  | "work_pause_resumed"
  /** Gêne localisée notée (zone seulement) ou levée. */
  | "discomfort_noted"
  | "discomfort_cleared"
  // Paywall
  | "paywall_viewed"
  | "paywall_plan_selected"
  | "paywall_cta_tapped"
  | "paywall_dismissed"
  | "paywall_compare_opened"
  | "free_tier_chosen"
  | "pro_paywall_viewed"
  | "pro_cta_tapped"
  | "locked_feature_tapped"
  // Achat
  | "purchase_started"
  | "purchase_completed"
  | "purchase_cancelled"
  | "purchase_failed"
  | "restore_tapped"
  | "restore_completed"
  | "promo_code_submitted"
  | "promo_code_result"
  | "promo_store_redeem_opened"
  | "winback_offer_viewed"
  | "winback_offer_tapped"
  | "winback_offer_dismissed"
  /** Promo de l'offering courante (cf. subscription/offeringPromo.ts) :
   * bandeau du paywall, puis écran de l'offre (app/promo-offer.tsx), ouvert
   * depuis le bandeau ou une fois à la sortie gratuite de l'onboarding. */
  | "promo_banner_viewed"
  | "promo_banner_tapped"
  | "promo_offer_viewed"
  | "promo_offer_accepted"
  | "promo_offer_dismissed"
  // Synchronisation : profil serveur recréé (envoi de fin d'onboarding perdu,
  // cf. lib/sync/profileRepair.ts) — mesure combien de comptes étaient touchés.
  | "sync_profile_repaired"
  // Coach IA
  | "coach_session_planned"
  | "coach_question_asked"
  | "coach_intent_opened"
  | "coach_program_chosen"
  | "coach_program_entry"
  | "onboarding_goal_chosen"
  | "guided_session_extended"
  | "session_feel_given"
  | "session_work_on_given"
  | "home_hero_tapped"
  | "program_retest_given"
  | "coach_program_skill_chosen"
  | "coach_program_level_given"
  | "coach_program_brief"
  | "program_block_started"
  | "program_block_adapted"
  | "program_block_finished"
  | "program_block_stopped"
  | "program_block_summary_opened"
  | "guided_session_from_program"
  | "program_session_started"
  | "guided_session_stopped"
  | "program_session_done"
  | "program_week_completed"
  | "program_session_adjusted"
  | "program_setup_step"
  | "program_setup_done"
  | "session_horse_after_given"
  | "coach_summary_viewed"
  | "coach_consent_given"
  | "coach_consent_declined"
  | "coach_consent_revoked"
  // Fil privé d'un cheval
  | "comment_posted"
  | "comment_reported"
  | "reaction_added"
  // Bibliothèque d'exercices
  | "exercise_added_to_session"
  | "exercise_favorited"
  | "manage_subscription_opened"
  // Après achat
  | "premium_welcome_viewed"
  | "premium_welcome_action"
  | "trial_reminder_scheduled"
  | "upsell_card_viewed"
  | "premium_nudge_shown"
  | "upsell_card_dismissed"
  // Activation
  | "horse_added"
  | "reminder_created"
  | "document_added"
  | "share_invite_sent"
  | "invite_partner_card_tapped"
  | "share_invite_message_opened"
  // Boucle d'invitation : un invité accepte (source : onboarding ou fenêtre
  // des invitations), puis crée peut-être son propre cheval (horse_added
  // avec shared_count > 0).
  | "invite_accepted"
  // Check-list d'un concours rangée au doigt (cf. components/ReorderableList).
  | "checklist_reordered"
  | "horse_shared"
  | "monthly_recap_shared"
  | "coach_resume_work"
  | "coach_week_ai"
  | "coach_week_planned"
  | "coach_week_viewed"
  | "flot_shared"
  | "tab_tip_dismissed"
  | "welcome_tour_closed"
  | "guided_session_finished"
  | "guided_session_pocket"
  | "guided_session_started"
  | "flot_won"
  | "milestone_shared"
  | "milestone_unlocked"
  | "milestone_screen_viewed"
  | "next_session_suggested"
  | "next_session_planned"
  | "trial_recap_viewed"
  | "trial_recap_dismissed"
  | "trial_recap_cta"
  | "billing_issue_banner_viewed"
  | "billing_issue_banner_tapped"
  | "living_horse_viewed"
  | "living_horse_cta"
  | "living_horse_coat_set"
  | "living_horse_gesture"
  | "bravo_sent"
  | "bravo_received_opened"
  | "memory_viewed"
  // « La semaine de {cheval} »
  | "week_card_viewed"
  | "week_need_tapped"
  | "week_need_filled"
  | "week_completed"
  | "week_target_changed"
  | "save_reward_shown"
  | "session_quick_logged"
  | "rosette_viewed"
  | "onboarding_horse_status"
  | "onboarding_rhythm_chosen"
  | "onboarding_rider_schedule"
  // Scan IA d'un document
  | "scan_started"
  | "scan_consent"
  | "scan_result"
  | "scan_applied"
  // « Planifier ma semaine » (notification du dimanche)
  | "week_plan_viewed"
  | "week_planned"
  // Carnet de santé « à jour »
  | "care_book_viewed"
  | "care_book_action"
  | "memory_opened"
  | "memory_dismissed"
  | "todo_reordered"
  | "app_recommended"
  | "review_prompt_requested"
  | "support_contacted"
  | "data_exported"
  | "year_review_shared"
  | "wrapped_opened"
  | "wrapped_completed"
  | "wrapped_shared"
  | "paywall_all_plans_tapped"
  | "referral_shared"
  | "referral_claimed"
  | "calendar_event_added"
  | "first_steps_action"
  | "first_steps_dismissed"
  | "notification_permission_result"
  | "competition_detailed"
  // Séance en direct (chrono, GPS) et sécurité en balade
  | "ride_started"
  | "ride_saved"
  | "ride_discarded"
  /** Bilan du mois des sorties vu (Premium, masqué en gratuit), cf. RideMonthStatsCard. */
  | "ride_stats_viewed"
  // Gratuit resserré (1.3.0, cf. subscription/freeTier.ts)
  | "history_limit_reached"
  | "goal_limit_reached"
  | "monthly_report_previewed"
  | "ride_safety_started"
  | "ride_safety_check"
  | "ride_safety_alert_sent"
  // Rappels
  | "notification_opened"
  | "session_reminder_action"
  // Usage (rétention : J1/J7/J30 se calculent sur app_opened dans PostHog)
  | "app_opened"
  /** Plantage JS (rendu ou erreur globale) : type et emplacement seulement,
   * jamais le message (cf. lib/crashReport.ts). Un fatal part au lancement
   * suivant (previous_launch). */
  | "app_crashed"
  // Formulaires en feuille (FormSheet) et recherche, 1.4.0
  | "create_started"
  | "create_completed"
  | "create_abandoned"
  | "search_used"
  | "near_goal_nudge_scheduled"
  | "living_horse_opened"
  | "living_horse_touched"
  | "session_created"
  // Suppression annulable (toast « Annuler ») : part des annulations = suppressions par erreur.
  | "item_deleted"
  // Météo chargée (une fois par lancement) : créneau pour monter proposé ? alertes ?
  | "weather_loaded"
  // Compte gratuit qui ouvre le coach avec ses questions offertes.
  | "coach_free_opened"
  // Carte de parrainage de l'Accueil (cf. referralNudgeLogic.ts).
  // Carte de séance partagée en story (cf. RideShareCard).
  | "ride_shared"
  // Tracé d'une séance exporté en GPX.
  | "ride_gpx_exported"
  // Lien public d'une séance : créé, partagé, supprimé (cf. RideShareBlock).
  | "ride_link_created"
  | "ride_link_shared"
  | "ride_link_revoked"
  // Itinéraire ouvert depuis un contact.
  | "contact_route_opened"
  // Relecture d'une séance en direct (cf. app/ride-replay.tsx).
  | "ride_replay_opened"
  // Langue de l'app choisie dans le Profil (cf. app/language.tsx) : choix et langue obtenue.
  | "language_changed"
  // Fond de carte choisi sous le tracé (relecture ou carte partagée, cf. mapViewLogic.ts).
  | "ride_map_style_changed"
  // Carte de la relecture ouverte en plein écran (cf. RideMapFullScreen).
  | "ride_map_expanded"
  // Écran Progression de la fiche d'un cheval.
  | "horse_progress_viewed"
  // Carnet de vie : l'historique d'un cheval en frise (1.4.0).
  | "life_book_viewed"
  // Évolution en photos d'un cheval (1.4.0).
  | "photo_evolution_viewed"
  | "photo_evolution_compared"
  // Profil > Compte > Changer d'adresse e-mail (1.4.0) : lien envoyé.
  | "email_change_requested"
  | "referral_nudge_viewed"
  | "referral_nudge_opened"
  | "referral_nudge_dismissed"
  // « Afficher la météo » touché (la demande de localisation vient de ce geste).
  | "weather_enable_tapped"
  | "deletion_undone"
  // Écurie Pro v2 : séance attribuée à quelqu'un d'autre, et cochée par son cavalier attribué.
  | "session_assigned"
  | "assigned_session_done"
  // Créneaux récurrents (Écurie Pro v2).
  | "slot_created"
  | "slot_ended"
  | "partnership_slots_migrated"
  | "slot_occurrence_cancelled"
  | "fee_added"
  | "task_created"
  | "monthly_report_shared"
  | "budget_exported"
  | "task_done"
  | "fee_marked"
  | "week_planning_viewed"
  // Écran Équipe (Écurie Pro v2).
  | "team_viewed"
  | "team_invite_sent"
  | "team_role_changed"
  | "team_member_revoked"
  | "shared_horse_left"
  | "session_completed"
  // Tâches « À faire » (cf. todos/)
  | "todo_created"
  | "todo_completed"
  // Tests A/B (cf. lib/experiments.ts)
  | "experiment_exposed";

/** Valeurs simples ; `$set` (objet) pose des propriétés sur la personne
 * PostHog, jamais une donnée personnelle (cf. acquisition_source). */
type Props = Record<string, string | number | boolean | null | undefined | Record<string, string>>;

type QueuedEvent = { event: string; distinct_id: string; timestamp: string; properties: Props };

let queue: QueuedEvent[] = [];
let distinctId: string | null = null;
let anonId: string | null = null;
let started = false;
let flushing = false;

function enabled(): boolean {
  return !!API_KEY;
}

async function getAnonId(): Promise<string> {
  if (anonId) return anonId;
  try {
    const stored = await SecureStore.getItemAsync(ANON_ID_KEY);
    if (stored) {
      anonId = stored;
      return stored;
    }
    const fresh = Crypto.randomUUID();
    await SecureStore.setItemAsync(ANON_ID_KEY, fresh);
    anonId = fresh;
    return fresh;
  } catch {
    // Keychain indisponible : identifiant de session, perdu au prochain lancement.
    anonId = anonId ?? Crypto.randomUUID();
    return anonId;
  }
}

const baseProps: Props = {
  $lib: "horsetrack-mobile",
  platform: Platform.OS,
  app_version: Constants.expoConfig?.version ?? null,
  // Build de production, preview, simulateur ou développement : écarte les
  // builds internes des tunnels (filtre « comptes de test » de PostHog).
  build_channel: resolveBuildChannel(process.env.EXPO_PUBLIC_BUILD_CHANNEL, __DEV__),
};

/** Session d'usage en cours (`$session_id`, UUIDv7), renouvelée après 30 min
 * sans événement (cf. lib/analyticsContext.ts). */
let session: AnalyticsSession | null = null;

function sessionIdAt(now: number): string {
  session = nextAnalyticsSession(session, now, (t) => uuidv7(t, Crypto.getRandomBytes(10)));
  return session.id;
}

/** Propriétés ajoutées à tous les événements suivants (variantes des tests
 * A/B, cf. lib/experiments.ts). Le temps de la session seulement. */
const superProps: Props = {};

export function setSuperProperty(key: string, value: string | number | boolean): void {
  superProps[key] = value;
}

/** Enregistre un événement. Synchrone côté appelant (fire-and-forget). */
export function track(event: AnalyticsEvent, props: Props = {}): void {
  if (!enabled()) {
    if (__DEV__) console.log(`[analytics] ${event}`, props);
    return;
  }
  const now = Date.now();
  const timestamp = new Date(now).toISOString();
  let $session_id: string | undefined;
  try {
    $session_id = sessionIdAt(now);
  } catch {
    // Aléa indisponible : l'événement part sans session plutôt que pas du tout.
  }
  void (async () => {
    try {
      const id = distinctId ?? (await getAnonId());
      queue.push({ event, distinct_id: id, timestamp, properties: { ...baseProps, ...superProps, ...props, $session_id } });
      if (queue.length >= FLUSH_AT) void flush();
    } catch {
      // best-effort
    }
  })();
}

/** Envoie la file. Les événements d'un envoi raté sont remis en file (une
 * seule fois — pas de croissance infinie hors ligne). */
export async function flush(): Promise<void> {
  if (!enabled() || flushing || queue.length === 0) return;
  flushing = true;
  const batch = queue;
  queue = [];
  try {
    const res = await fetch(`${HOST}/batch/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ api_key: API_KEY, batch }),
    });
    if (!res.ok && res.status >= 500) queue = [...batch, ...queue].slice(-200);
  } catch {
    queue = [...batch, ...queue].slice(-200);
  } finally {
    flushing = false;
  }
}

/** Rattache les événements au compte Supabase (même identifiant que
 * l'app_user_id RevenueCat, donc que les événements serveur du webhook). */
async function identify(userId: string): Promise<void> {
  if (distinctId === userId) return;
  const anon = await getAnonId();
  distinctId = userId;
  if (!enabled()) return;
  queue.push({
    event: "$identify",
    distinct_id: userId,
    timestamp: new Date().toISOString(),
    properties: { ...baseProps, $anon_distinct_id: anon },
  });
}

/** Déconnexion : les événements suivants repartent sur un nouvel anonyme. */
async function reset(): Promise<void> {
  await flush();
  distinctId = null;
  anonId = null;
  try {
    await SecureStore.deleteItemAsync(ANON_ID_KEY);
  } catch {
    // best-effort
  }
}

/** À appeler une fois au démarrage (cf. app/_layout.tsx). */
export function startAnalytics(): void {
  if (started) return;
  started = true;
  supabase.auth
    .getSession()
    .then(({ data }) => (data.session?.user ? identify(data.session.user.id) : undefined))
    .catch(() => {});
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_IN" && session?.user) void identify(session.user.id).catch(() => {});
    else if (event === "SIGNED_OUT") void reset();
  });
  // Ouverture de l'app (lancement, puis chaque retour au premier plan) : la
  // base des courbes de rétention. Sans clé PostHog, track() ne fait rien.
  track("app_opened", { cold: true });
  if (!enabled()) return;
  setInterval(() => void flush(), FLUSH_INTERVAL_MS);
  AppState.addEventListener("change", (state) => {
    if (state === "active") track("app_opened", { cold: false });
    else void flush();
  });
}
