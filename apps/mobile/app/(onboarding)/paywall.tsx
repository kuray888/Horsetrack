import { useRef } from "react";
import { enterApp } from "@/lib/enterApp";
import { readJson } from "@/lib/localStore";
import { usePromoBanner } from "@/subscription/usePromoBanner";
import { shouldShowExitOffer } from "@/subscription/offeringPromo";
import { leadBenefitFor } from "@/onboarding/needs";
import { EXIT_OFFER_KEY, type PromoOfferSource } from "../promo-offer";
import { Alert } from "react-native";
import { router } from "expo-router";
import { PaywallView } from "@/components/PaywallView";
import {
  computeIsActiveOrTrialing,
  maxHorses,
  useSubscribeFlow,
  useSubscription,
  type BillingPeriod,
  type Persisted,
} from "@/subscription/store";
import { track } from "@/lib/analytics";
import { markOnboardingCompleted } from "@/onboarding/completion";
import { useOnboarding } from "@/onboarding/store";
import { RIDER_LEVEL_TO_HORSE_LEVEL } from "@/onboarding/options";
import { useHorses } from "@/horses/store";
import { useRiderProfile } from "@/rider/store";
import { pullCloudData, pushRiderProfile } from "@/lib/cloudSync";
import { pullPendingInvites } from "@/lib/sharing";
import { requestServerSubscriptionSync } from "@/lib/subscriptionSync";
import { useAgenda } from "@/agenda/store";
import { useSessions } from "@/sessions/store";
import { APPT_META } from "@/agenda/meta";
import { appointmentReminderContent } from "@/agenda/reminderContent";
import { computeReminderTrigger, scheduleReminder } from "@/lib/notifications";
import { appointmentReminderUrl } from "@/lib/notificationLinks";
import { FIRST_CARE_TIME, firstActionDate, type FirstActionDraft } from "@/onboarding/firstAction";
import { t } from "@/i18n";

/** Attente maximale de l'envoi du cheval au serveur avant d'y rattacher le
 * premier soin ou la première séance. */
const HORSE_SYNC_WAIT_MS = 8000;


/** Pivot freemium du 2026-09-03 (v2) : présente l'abonnement Premium à la fin
 * de l'onboarding, mais reste "skippable" via onSkip — contrairement à
 * l'ancien palier unique, il existe un vrai palier gratuit permanent pour
 * continuer sans payer (cf. PaywallView "Continuer avec le palier gratuit"). */
export default function OnboardingPaywall() {
  const { rider, horses, firstAction, needs } = useOnboarding();
  const { replaceHorses, hydrateFromCloud } = useHorses();
  const { addAppointment } = useAgenda();
  const { addSession } = useSessions();
  const { setRiderProfile } = useRiderProfile();
  const { submitting, subscribe, restoring, restore } = useSubscribeFlow();
  const subscription = useSubscription();
  // `finish` enchaîne plusieurs envois réseau (secondes) : un second toucher sur
  // « Continuer avec la version gratuite » (ou achat + lien) le relançait en
  // parallèle — premier soin créé en double, deux navigations vers l'Accueil.
  const finishing = useRef(false);
  const promoBanner = usePromoBanner();

  // `justSubscribed` : statut renvoyé par subscribe() juste après un achat/essai
  // réussi — à utiliser au lieu de `subscription` (cf. useSubscription()
  // ci-dessus) quand il est fourni, car ce dernier reste sur sa valeur au
  // moment du rendu précédent l'achat (le re-render déclenché par
  // applyCustomerInfo() n'arrive pas avant que ce closure ne s'exécute).
  // Chevaux nommés du brouillon, cheval principal en tête — cités dans le
  // titre du paywall et dans le lien de sortie gratuite (cf. PaywallView).
  const draftHorses = [...horses]
    .filter((h) => h.name.trim().length > 0)
    .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
  const namedHorses = draftHorses.map((h) => h.name.trim());
  // Photo du cheval cité en premier dans le titre — jamais celle d'un autre.
  const heroPhotoUrl = draftHorses[0]?.photoUrl ?? null;
  // Plusieurs chevaux : la conséquence du choix gratuit est dite AVANT le
  // clic (seul le cheval principal est gardé), pas découverte après coup
  // dans une alerte.
  const skipLabel =
    namedHorses.length > 1 ? t("Continuer avec {v} seulement (gratuit)", { v: namedHorses[0] }) : t("Continuer avec la version gratuite");

  /**
   * Transforme le premier soin ou la première séance choisi à l'onboarding
   * (cf. first-action.tsx) en vrai rendez-vous ou vraie séance du cheval
   * principal. Lancé en arrière-plan : il attend que le cheval soit connu du
   * serveur (le rendez-vous le référence, un envoi trop tôt serait refusé),
   * 8 s au plus, sans retarder l'arrivée sur l'Accueil. Le rappel n'est
   * programmé que si la notification a été autorisée sur first-action.tsx.
   */
  async function createFirstAction(action: FirstActionDraft, horseId: string, horseName: string, synced: Promise<unknown>) {
    const date = firstActionDate(action);
    if (!date) return;
    await Promise.race([synced, new Promise((resolve) => setTimeout(resolve, HORSE_SYNC_WAIT_MS))]);
    if (action.kind === "care") {
      const title = APPT_META[action.careType].label;
      let reminderNotificationId: string | null = null;
      // La veille à 9 h ; si c'est déjà passé (soin demain), le jour même à 8 h.
      const dayBefore = action.reminder ? computeReminderTrigger(date, FIRST_CARE_TIME, "1d") : null;
      const sameDay = action.reminder && !dayBefore ? computeReminderTrigger(date, FIRST_CARE_TIME, "1h") : null;
      const trigger = dayBefore ?? sameDay;
      const reminderOption = dayBefore ? "1d" : "1h";
      if (trigger) {
        const content = appointmentReminderContent(title, date, FIRST_CARE_TIME, "", horseName);
        reminderNotificationId = await scheduleReminder(content.title, content.body, trigger, appointmentReminderUrl(action.careType, horseId)).catch(
          () => null
        );
      }
      addAppointment({
        horseId,
        type: action.careType,
        title,
        date,
        time: FIRST_CARE_TIME,
        location: "",
        notes: "",
        reminder: reminderNotificationId ? reminderOption : "none",
        reminderNotificationId,
        emailReminderId: null,
        dossard: null,
        professional: null,
        cost: null,
        nextDueDate: null,
        nextDueNotificationId: null,
      });
      if (reminderNotificationId) track("reminder_created", { type: action.careType, reminder: reminderOption });
    } else {
      addSession({
        horseId,
        activityType: action.activity,
        customActivityLabel: null,
        date,
        time: "",
        durationMinutes: null,
        intensity: null,
        notes: "",
      }, { source: "onboarding" });
    }
    track("onboarding_first_action_created", { kind: action.kind });
  }

  async function finish(justSubscribed?: Persisted, promoNext?: PromoOfferSource) {
    if (finishing.current) return;
    finishing.current = true;
    try {
      await runFinish(justSubscribed, promoNext);
    } catch (e) {
      // Rien d'irréparable n'a été fait avant l'échec : on rouvre le bouton.
      finishing.current = false;
      throw e;
    }
  }

  async function runFinish(justSubscribed?: Persisted, promoNext?: PromoOfferSource) {
    const premium = !!justSubscribed && computeIsActiveOrTrialing(justSubscribed);
    track("onboarding_completed", {
      choice: premium ? justSubscribed!.status : "free",
      horse_count: namedHorses.length,
    });
    // Ce compte a-t-il déjà terminé l'onboarding ailleurs ? Cas réel : sur
    // account.tsx, un email déjà utilisé propose "connecte-toi plutôt" — une
    // fois connecté, on atterrit quand même ici avec un brouillon d'onboarding
    // local (chevaux/réponses bidon). Sans ce contrôle, replaceHorses()
    // écraserait la vraie écurie du compte, et pushHorses() (cf. cloudSync.ts)
    // supprimerait ensuite côté serveur tout cheval absent de ce brouillon —
    // perte de données irréversible constatée en pratique. Erreur réseau ⇒ on
    // suppose "compte neuf" comme avant plutôt que de bloquer tout l'onboarding.
    const existing = await pullCloudData().catch(() => null);
    if (existing) {
      setRiderProfile(existing.rider);
      hydrateFromCloud(existing.horses);
      Alert.alert(
        t("Compte existant retrouvé"),
        t("Ce compte avait déjà une écurie — tes réponses d'inscription n'ont pas été utilisées, on a restauré tes données existantes.")
      );
    } else {
      // setRiderProfile()/replaceHorses() persistent localement ET poussent vers
      // le cloud en best-effort (cf. lib/cloudSync.ts).
      // L'onboarding ne propose pas encore de type d'objectif personnalisé
      // (cf. edit-rider-modal.tsx, seul écran à l'offrir pour l'instant).
      const newRider = { ...rider, primaryGoalCustom: null };
      setRiderProfile(newRider);
      // Sans cet await, le push de replaceHorses() ci-dessous (pushHorses,
      // cf. cloudSync.ts) démarre son propre getOwnerProfile() quasiment en
      // même temps que celui déclenché par setRiderProfile() — un aller-retour
      // réseau contre deux (SELECT+INSERT) : pushHorses le perd presque à
      // chaque fois, trouve encore aucune ligne rider_profiles et abandonne
      // silencieusement (return []), sans jamais réessayer derrière. L'écurie
      // créée à l'onboarding restait alors locale-only, invisible tant que
      // l'utilisateur ne réinstallait pas l'app / ne changeait pas d'appareil
      // (cf. audit du 2026-09-09).
      await pushRiderProfile(newRider).catch(() => {});
      // L'achat vient d'avoir lieu AVANT la création de ce profil : le webhook
      // RevenueCat a pu arriver trop tôt (il réessaie, mais au mieux dans 5
      // min). Relecture immédiate pour que les chevaux en plus ne soient pas
      // refusés par le quota gratuit (cf. lib/subscriptionSync.ts).
      if (justSubscribed && computeIsActiveOrTrialing(justSubscribed)) await requestServerSubscriptionSync();
      // Le profil sportif du cheval (discipline/niveau) n'est plus demandé à
      // l'onboarding (cf. onboarding/options.ts) — un cheval hérite par défaut
      // de la discipline/du niveau déjà déclarés par le cavalier plutôt que de
      // rester sans discipline/niveau (requis, cf. replaceHorses qui écarterait
      // sinon silencieusement tout cheval qui ne les a pas).
      const horsesWithSportProfile = horses.map((h) => ({
        ...h,
        discipline: h.discipline ?? rider.mainDiscipline,
        level: h.level ?? (rider.level ? RIDER_LEVEL_TO_HORSE_LEVEL[rider.level] : "CLUB"),
      }));
      // horses.tsx laisse ajouter autant de chevaux qu'on veut pendant
      // l'onboarding (juste un avertissement textuel "le premier est
      // gratuit, les suivants avec Premium"), sans bloquer — la décision
      // gratuit/Premium n'est prise qu'ici, à la toute fin. Sans cette
      // troncature, un compte resté gratuit voyait les chevaux en trop
      // apparaître normalement en local (éditables, utilisables partout)
      // alors que le serveur les rejette silencieusement un par un (cf.
      // rls.sql horses_insert_own + cloudSync.ts pushHorses) : des chevaux
      // fantômes qui disparaîtraient sans prévenir à la moindre réinstallation
      // ou changement d'appareil (cf. audit du 2026-09-12). Garde le cheval
      // principal en priorité, cohérent avec l'étoile déjà affichée sur
      // horses.tsx.
      const limit = maxHorses(justSubscribed ?? subscription);
      const withinLimit =
        horsesWithSportProfile.length <= limit
          ? horsesWithSportProfile
          : [...horsesWithSportProfile].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary)).slice(0, limit);
      const { primaryId, synced } = replaceHorses(withinLimit);
      const primaryName = withinLimit.find((h) => h.isPrimary)?.name.trim() ?? withinLimit[0]?.name.trim() ?? "";
      if (firstAction && primaryId) void createFirstAction(firstAction, primaryId, primaryName, synced).catch(() => {});
      if (withinLimit.length < horsesWithSportProfile.length) {
        Alert.alert(
          t("Un seul cheval sur le palier gratuit"),
          t("Le palier gratuit est limité à 1 cheval — seul {v} a été conservé. Passe à Premium depuis ton profil pour ajouter les autres.", { v: withinLimit[0]?.name ?? "ton premier cheval" })
        );
      }
    }
    // Le compte créé juste avant (cf. account.tsx) donne une session dans le
    // cas standard. Si la confirmation par email est activée côté Supabase, la
    // session n'existe pas encore et le push échoue silencieusement — il sera
    // retenté à la prochaine modification, ou au prochain login.
    await markOnboardingCompleted();
    // Signale une éventuelle invitation reçue avant l'inscription (cf.
    // lib/sharing.ts) — le cheval partagé lui-même n'apparaîtra qu'à la
    // prochaine connexion (cf. (auth)/login.tsx, qui fusionne pullSharedHorses
    // avec l'écurie possédée), limite acceptée pour ce cas rare.
    const invites = await pullPendingInvites().catch(() => []);
    enterApp();
    // Une invitation en attente (cheval partagé) passe avant la bienvenue
    // Premium : c'est une action attendue par quelqu'un d'autre.
    if (invites.length > 0) router.push("/invites-modal");
    else if (premium) router.push("/premium-welcome");
    // L'offre s'ouvre sur l'Accueil : le profil existe alors côté serveur, qui
    // peut valider le code (impossible pendant l'onboarding). Par-dessus les
    // invitations s'il y en a : elles réapparaissent en la fermant.
    if (!premium && promoNext) router.push({ pathname: "/promo-offer", params: { from: promoNext } });
  }

  /** Version gratuite choisie : une seule fois, l'offre en cours s'il y en a
   * une (cf. shouldShowExitOffer), ouverte juste après l'arrivée sur
   * l'Accueil — fermeture visible immédiatement. */
  async function skipToFree() {
    const alreadyShown = await readJson<boolean>(EXIT_OFFER_KEY, false);
    const exitOffer = shouldShowExitOffer({ banner: promoBanner ?? null, alreadyShown });
    await finish(undefined, exitOffer ? "onboarding_exit" : undefined);
  }

  // Premier soin choisi à l'onboarding : cité dans « Ce que Premium change
  // pour … » (la séance, elle, reste gratuite).
  const firstCareDate = firstAction?.kind === "care" ? firstActionDate(firstAction) : null;
  const nextCare = firstAction?.kind === "care" && firstCareDate ? { label: APPT_META[firstAction.careType].label, date: firstCareDate } : null;

  async function onSubscribe(period: BillingPeriod) {
    await subscribe(period, finish, "onboarding");
  }

  return (
    <PaywallView
      placement="onboarding"
      leadBenefit={leadBenefitFor(needs)}
      horseNames={namedHorses}
      heroPhotoUrl={heroPhotoUrl}
      onSubscribe={onSubscribe}
      onSkip={() => void skipToFree()}
      // Bandeau de la promo : seulement avec un seul cheval, que la version
      // gratuite garde entier (au-delà, finir en gratuit écarterait les
      // autres chevaux avant que la remise soit confirmée).
      onPromoSelected={namedHorses.length <= 1 ? () => void finish(undefined, "onboarding_banner") : undefined}
      skipLabel={skipLabel}
      nextCare={nextCare}
      // Abonnement retrouvé : l'onboarding se termine comme après un achat
      // (chevaux gardés, bienvenue Premium), au lieu de rester sur le paywall.
      onRestore={() => void restore((persisted) => finish(persisted))}
      submitting={submitting}
      restoring={restoring}
    />
  );
}
