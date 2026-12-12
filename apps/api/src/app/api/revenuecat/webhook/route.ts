import { NextRequest, NextResponse } from "next/server";
import { billingIssueEmail } from "@/lib/billingIssue";
import { secretMatches } from "@/lib/rateLimit";
import { z } from "zod";
import { db, Prisma, SubscriptionStatus, SubscriptionTier } from "@cheval/db";
import { analyticsEventForRevenueCat, captureServerEvent } from "@/lib/analytics";
import { billingPeriodFromProductId, grantFieldsForEvent } from "@/lib/revenuecatEntitlement";
import { fetchEntitlementState, isAnonymousAppUserId, isRevenueCatApiConfigured } from "@/lib/revenuecatApi";
import { applyEntitlementState } from "@/lib/subscriptionSync";
import { recordOfferCodeConversion } from "@/lib/promoConversion";
import { rewardReferrerIfDue } from "@/lib/referralReward";
import { tierFromEntitlementIds } from "@/lib/plans";

/**
 * Entitlement RevenueCat du palier payant unique — doit correspondre
 * exactement à celui créé dans le dashboard (cf.
 * apps/mobile/src/lib/revenuecat.ts). Pivot tarifaire du 2026-09-03 : plus
 * de distinction Paddock/Grand Prix, un seul entitlement (`grand_prix`,
 * réutilisé tel quel pour ne pas dépendre d'une reconfiguration store).
 * Pivot chevaux illimités du 2026-09-05 (v3) : l'entitlement `extra_horse`
 * n'est plus lu ici (Premium n'a plus de quota à dépasser) — `extraHorseSlots`
 * reste en base (non supprimé) mais n'est plus mis à jour par ce webhook.
 */

// Tous les champs restent optionnels (au lieu de `required`) pour ne pas
// transformer un event sans entitlement pertinent — déjà ignoré plus bas via
// `event?.app_user_id` — en rejet 400 : seule la FORME des champs présents
// est vérifiée (ex: `id` doit être une string si fourni), pas leur présence.
const eventSchema = z.object({
  id: z.string().optional(),
  type: z.string().optional(),
  app_user_id: z.string().optional(),
  event_timestamp_ms: z.number().optional(),
  entitlement_ids: z.array(z.string()).optional(),
  // "PROMOTIONAL" : octroi d'entitlement promotionnel/à vie depuis le
  // dashboard RevenueCat (ex. compte de test), absent des 3 valeurs
  // habituelles d'un achat store — sa présence faisait échouer le parsing
  // (400), donc le webhook entier pour cet event (RevenueCat marque ça
  // "Failure" et ne réessaie qu'avec le même payload, donc échoue à
  // l'identique indéfiniment) : rider_profiles n'était alors jamais mis à
  // jour, laissant ces comptes bloqués sur "Abonnement non reconnu par le
  // serveur" malgré un entitlement actif côté RevenueCat (cf. audit du
  // 2026-09-12).
  //
  // Chaîne libre plutôt qu'une énumération : RevenueCat en ajoute (ex.
  // "PREPAID" pour les forfaits prépayés Google Play), et chaque valeur
  // inconnue reproduisait exactement cet échec définitif.
  period_type: z.string().optional(),
  product_id: z.string().optional(),
  expiration_at_ms: z.number().nullable().optional(),
  // Analytics uniquement (cf. lib/analytics.ts) : RENEWAL qui clôt un essai.
  is_trial_conversion: z.boolean().optional(),
  cancel_reason: z.string().optional(),
  store: z.string().optional(),
  // TRANSFER uniquement (cf. handleTransfer) : ni app_user_id ni
  // entitlement_ids dans ce cas, seulement les comptes d'origine/destination.
  transferred_from: z.array(z.string()).optional(),
  transferred_to: z.array(z.string()).optional(),
  // Code d'offre store utilisé pour l'achat (suivi des codes promo, cf.
  // lib/promoConversion.ts).
  offer_code: z.string().nullable().optional(),
});

type RevenueCatEvent = z.infer<typeof eventSchema>;

/**
 * Webhook RevenueCat (Project Settings > Webhooks) — source de vérité pour
 * l'entitlement abonnement. RevenueCat envoie le secret configuré dans le
 * dashboard via le header Authorization ; on le compare ici. `app_user_id`
 * est l'id Supabase Auth (cf. Purchases.logIn côté mobile), qui est aussi
 * `rider_profiles.userId` (le trigger `handle_new_user` recopie l'uuid
 * Supabase en texte dans public.users.id — cf. rls.sql).
 *
 * Ne traite que l'entitlement du palier payant (grand_prix) — plus d'add-on
 * "cheval supplémentaire" (extra_horse) depuis le pivot chevaux illimités du
 * 2026-09-05 (v3), Premium n'ayant plus de quota à dépasser.
 *
 * Idempotence et ordre : RevenueCat garantit une livraison "at-least-once",
 * sans garantie d'ordre. `RevenueCatWebhookEvent` déduplique par `event.id`
 * (le même événement rejoué deux fois ne s'applique qu'une fois) ;
 * `rider_profiles.lastWebhookEventAt` empêche en plus un événement plus
 * ancien (retry tardif, ex. une CANCELLATION livrée en retard) d'écraser un
 * état déjà mis à jour par un événement plus récent (ex. un RENEWAL).
 */
export async function POST(req: NextRequest) {
  const expected = process.env.REVENUECAT_WEBHOOK_SECRET;
  const auth = req.headers.get("authorization");
  if (!secretMatches(auth, expected)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let event: RevenueCatEvent;
  try {
    const body = await req.json();
    const parsed = eventSchema.safeParse(body.event ?? {});
    if (!parsed.success) {
      return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
    }
    event = parsed.data;
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  if (event.type === "TRANSFER") return handleTransfer(event);

  const entitlementIds = event?.entitlement_ids ?? [];
  const paidTier = tierFromEntitlementIds(entitlementIds);
  const hasEntitlement = paidTier !== null;

  if (!event?.app_user_id || !hasEntitlement) {
    return NextResponse.json({ received: true });
  }

  // Octroi ou prolongation de l'accès — achat store comme octroi
  // promotionnel (cf. lib/revenuecatEntitlement.ts GRANT_EVENT_TYPES).
  const grantFields = grantFieldsForEvent(event);

  // Un achat fait au paywall d'onboarding précède la création de la ligne
  // rider_profiles (cf. mobile (onboarding)/paywall.tsx : subscribe() puis
  // finish() → pushRiderProfile). Si le webhook gagne la course, l'update
  // ci-dessous ne touchait AUCUNE ligne, l'événement était pourtant marqué
  // traité — et l'insertion faite ensuite par l'app est forcée à EXPIRED
  // (cf. rls.sql protect_rider_profile_entitlements) : abonné dans l'app,
  // gratuit pour le serveur, définitivement (cf. audit du 2026-09-30).
  // Vérifié AVANT le claim de dédoublonnage : une réponse non-2xx fait
  // réessayer RevenueCat plus tard (5, 10, 20, 40, 80 min), le temps que
  // l'app crée le profil.
  if (grantFields) {
    const profile = await db.riderProfile.findUnique({ where: { userId: event.app_user_id }, select: { id: true } });
    if (!profile) {
      console.warn("[revenuecat:webhook] profil absent, octroi à réessayer", event.type, event.id);
      return NextResponse.json({ error: "Profil pas encore créé, réessaie plus tard." }, { status: 503 });
    }
  }

  // RevenueCat redélivre un event tant qu'on ne répond pas 200 (timeout réseau
  // côté nous, par ex.) — `create` sur la PK fait office de claim atomique :
  // si cet `event.id` est déjà passé, P2002 et on sort sans re-traiter.
  if (event.id) {
    try {
      await db.revenueCatWebhookEvent.create({ data: { id: event.id } });
    } catch (e) {
      const alreadyProcessed = e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
      if (alreadyProcessed) return NextResponse.json({ received: true });
      throw e;
    }
  }

  // Si le traitement échoue après le claim, l'événement ne doit PAS rester
  // marqué « traité » : RevenueCat réessaierait, mais il serait ignoré, et un
  // abonné ayant payé resterait gratuit pour le serveur. On rend le claim puis
  // on remonte l'erreur (500 → nouvelle livraison).
  try {
    return await applyEvent(event, paidTier, grantFields);
  } catch (e) {
    if (event.id) await db.revenueCatWebhookEvent.delete({ where: { id: event.id } }).catch(() => {});
    throw e;
  }
}

async function applyEvent(
  event: RevenueCatEvent,
  paidTier: ReturnType<typeof tierFromEntitlementIds>,
  grantFields: ReturnType<typeof grantFieldsForEvent>
) {
  const userId = event.app_user_id as string;

  // Après la déduplication ci-dessus : chaque événement n'est compté qu'une
  // fois. N'influence en rien le traitement qui suit.
  const analyticsEvent = analyticsEventForRevenueCat(event);
  if (analyticsEvent) {
    await captureServerEvent(userId, analyticsEvent, {
      product_id: event.product_id,
      period_type: event.period_type,
      billing_period: billingPeriodFromProductId(event.product_id),
      cancel_reason: event.cancel_reason,
      store: event.store,
      // SANDBOX (TestFlight, tests) ou PRODUCTION : sans lui, les achats de test
      // comptaient dans la conversion (le serveur n'a pas de build_channel).
      environment: (event as { environment?: string }).environment ?? "unknown",
    });
  }

  const tier: SubscriptionTier | null =
    paidTier === "PRO" ? SubscriptionTier.PRO : paidTier === "GRAND_PRIX" ? SubscriptionTier.GRAND_PRIX : null;
  // Anti-réordonnancement (cf. audit sécurité) : RevenueCat garantit une
  // livraison "at-least-once" mais pas l'ordre — sans cette garde, un retry
  // tardif d'un événement périmé (ex. une CANCELLATION livrée en retard)
  // pourrait écraser un état déjà mis à jour par un événement plus récent
  // (ex. un RENEWAL). Sans event_timestamp_ms (absent du payload), on ne
  // peut pas garantir l'ordre, donc on applique quand même (comportement
  // inchangé) — le dedup par event.id ci-dessus reste la protection contre
  // le rejeu exact du même événement.
  const eventTimestamp = event.event_timestamp_ms ? new Date(event.event_timestamp_ms) : null;
  const orderingWhere = eventTimestamp
    ? { OR: [{ lastWebhookEventAt: null }, { lastWebhookEventAt: { lt: eventTimestamp } }] }
    : {};

  if (grantFields) {
    await db.riderProfile.updateMany({
      where: { userId, ...orderingWhere },
      data: {
        revenuecatId: userId,
        ...(tier ? { ...grantFields, subscriptionTier: tier } : {}),
        lastWebhookEventAt: eventTimestamp ?? undefined,
      },
    });
    if (event.offer_code) await recordOfferCodeConversion(userId, event.offer_code, eventTimestamp ?? new Date());
    // Parrainage : premier vrai paiement d'un filleul → un mois offert au
    // parrain. Jamais bloquant pour le traitement de l'abonnement.
    await rewardReferrerIfDue(userId, event).catch((e) => console.warn("[referral] récompense échouée", e));
    return NextResponse.json({ received: true });
  }

  switch (event.type) {
    case "CANCELLATION": {
      // Une résiliation (renouvellement automatique désactivé, y compris
      // pendant l'essai) NE coupe PAS l'accès : Apple/Google le laissent
      // jusqu'à la fin de la période payée ou de l'essai, et l'app aussi (cf.
      // entitlement RevenueCat toujours actif). Passer le statut à CANCELLED
      // ici retirait Premium côté serveur (rls.sql rider_is_active_or_trialing
      // ne reconnaît qu'ACTIVE/TRIALING) des mois avant la fin payée : l'app
      // affichait Premium pendant que chaque écriture Premium était rejetée.
      // La fin d'accès arrive avec l'événement EXPIRATION.
      //
      // Seule exception : un remboursement (expiration déjà passée, cf.
      // RevenueCat « cancel_reason: CUSTOMER_SUPPORT ») retire l'accès tout
      // de suite.
      const accessAlreadyEnded = event.expiration_at_ms != null && event.expiration_at_ms <= Date.now();
      const tierFields = tier && accessAlreadyEnded ? { subscriptionStatus: SubscriptionStatus.EXPIRED } : {};
      await db.riderProfile.updateMany({
        where: { userId, ...orderingWhere },
        data: { ...tierFields, lastWebhookEventAt: eventTimestamp ?? undefined },
      });
      break;
    }
    case "EXPIRATION": {
      const tierFields = tier ? { subscriptionStatus: SubscriptionStatus.EXPIRED } : {};
      await db.riderProfile.updateMany({
        where: { userId, ...orderingWhere },
        data: { ...tierFields, lastWebhookEventAt: eventTimestamp ?? undefined },
      });
      break;
    }
    case "BILLING_ISSUE": {
      // Paiement refusé au renouvellement : e-mail tout de suite (envoyé par
      // le cron des rappels sous 15 min, cf. cron/email-reminders), une fois
      // par événement (déduplication ci-dessus). L'accès ne change pas ici :
      // délai de grâce ou EXPIRATION décident.
      if (event.store === "APP_STORE" || event.store === "PLAY_STORE") {
        const { subject, body } = billingIssueEmail(event.store);
        await db.emailReminder.create({ data: { userId, sendAt: new Date(), subject, body } }).catch((e) => {
          // Compte sans ligne users (supprimé) : rien à prévenir.
          console.warn("[revenuecat:webhook] e-mail d'échec de paiement non programmé", e);
        });
      }
      break;
    }
    default:
      break;
  }

  return NextResponse.json({ received: true });
}

/**
 * TRANSFER : RevenueCat a déplacé des achats d'un compte à un autre — typiquement
 * « Restaurer les achats » sur un compte recréé avec le même identifiant Apple.
 * L'événement ne dit ni l'entitlement ni son statut : jusqu'ici il était ignoré,
 * et le nouveau compte restait gratuit pour le serveur alors que l'app
 * l'affichait Premium (cf. audit du 2026-09-30). On relit donc l'état réel de
 * chaque compte concerné chez RevenueCat.
 *
 * Destination sans profil (onboarding pas terminé) : 503 pour que RevenueCat
 * réessaie. Origine : rétrogradée si elle n'a plus d'accès (cf.
 * applyEntitlementState, qui épargne les essais par code promo).
 */
async function handleTransfer(event: RevenueCatEvent) {
  if (!isRevenueCatApiConfigured()) {
    console.warn("[revenuecat:webhook] TRANSFER ignoré : REVENUECAT_SECRET_API_KEY absente");
    return NextResponse.json({ received: true });
  }
  const destinations = (event.transferred_to ?? []).filter((id) => !isAnonymousAppUserId(id));
  const origins = (event.transferred_from ?? []).filter((id) => !isAnonymousAppUserId(id));

  let retry = false;
  for (const userId of destinations) {
    const state = await fetchEntitlementState(userId);
    if (!state) {
      retry = true;
      continue;
    }
    if ((await applyEntitlementState(userId, state, { allowDowngrade: false })) === "no-profile" && state.active) {
      retry = true;
    }
  }
  for (const userId of origins) {
    // Compte d'origine supprimé : rien à rétrograder, et surtout ne pas
    // l'interroger — GET /subscribers recréerait chez RevenueCat le client que
    // la suppression du compte vient d'effacer.
    const profile = await db.riderProfile.findUnique({ where: { userId }, select: { id: true } });
    if (!profile) continue;
    const state = await fetchEntitlementState(userId);
    if (!state) {
      retry = true;
      continue;
    }
    await applyEntitlementState(userId, state, { allowDowngrade: true });
  }
  if (retry) {
    return NextResponse.json({ error: "Transfert pas encore applicable, réessaie plus tard." }, { status: 503 });
  }
  return NextResponse.json({ received: true });
}
