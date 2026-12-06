import { Linking, Platform } from "react-native";
import Constants, { ExecutionEnvironment } from "expo-constants";
import type { PurchasesPackage } from "react-native-purchases";
import type { BillingPeriod } from "@/subscription/store";
import { FALLBACK_PRICE, FORCE_EUR_PRICES, formatStorePrice } from "@/subscription/paywallLogic";

const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

type PurchasesStatic = typeof import("react-native-purchases").default;
type IntroEligibilityStatus = typeof import("react-native-purchases").INTRO_ELIGIBILITY_STATUS;

/**
 * Coupe-circuit : désactive le SDK si aucune clé API n'est configurée pour la
 * plateforme courante. En Expo Go, react-native-purchases bascule de toute
 * façon en "Preview API Mode" (cf. node_modules/react-native-purchases/dist/utils/environment.js),
 * donc la clé Test Store RevenueCat suffit pour tester le flux complet sans
 * build natif. A repasser à `true` seulement si le SDK doit être désactivé
 * temporairement (debug, incident, etc.).
 */
const TEMP_DISABLE_REVENUECAT = false;

// require() (module entier, pas juste `.default`) plutôt qu'un import statique :
// permet de ne jamais charger le module quand TEMP_DISABLE_REVENUECAT est actif,
// et donne accès à la fois à la classe Purchases et aux enums (ex.
// INTRO_ELIGIBILITY_STATUS, cf. isGrandPrixTrialEligible) sans un second
// require().
// eslint-disable-next-line @typescript-eslint/no-require-imports
const purchasesModule = TEMP_DISABLE_REVENUECAT ? null : (require("react-native-purchases") as {
  default: PurchasesStatic;
  INTRO_ELIGIBILITY_STATUS: IntroEligibilityStatus;
});
const Purchases: PurchasesStatic | null = purchasesModule?.default ?? null;

/**
 * Identifiant d'entitlement RevenueCat du palier payant unique — cf. pivot
 * tarifaire du 2026-09-03 (plus de distinction Paddock/Grand Prix). Réutilise
 * délibérément l'identifiant `grand_prix` déjà créé dans le dashboard
 * RevenueCat plutôt que d'en recréer un nouveau, pour ne pas dépendre d'une
 * reconfiguration store externe pour ce renommage de code.
 */
export const ENTITLEMENT_ID = "grand_prix";

/** Écurie Pro (cf. apps/api/src/lib/plans.ts) : ses produits portent AUSSI
 * l'entitlement Premium dans RevenueCat, si bien que tout ce qui est Premium
 * reste ouvert ; celui-ci ne fait qu'ajouter les avantages Pro. */
export const PRO_ENTITLEMENT_ID = "ecurie_pro";

/** Offre RevenueCat dédiée à Écurie Pro (Offerings → identifiant exact). */
const PRO_OFFERING_ID = "ecurie_pro";

export type Plan = "premium" | "pro";

/** Identifiants de package RevenueCat — custom (pas les `$rc_monthly`/`$rc_annual`
 * spéciaux, réservés à une offering à un seul produit) : le palier unique ×
 * 2 fréquences, à créer avec ces identifiants exacts dans le dashboard
 * RevenueCat. Plus d'add-on "cheval supplémentaire" depuis le pivot chevaux
 * illimités du 2026-09-05 (v3) — Premium n'a plus de quota à contourner. */
const PACKAGE_IDENTIFIER: Record<Plan, Record<BillingPeriod, string>> = {
  premium: { MONTHLY: "grand_prix_monthly", ANNUAL: "grand_prix_annual" },
  pro: { MONTHLY: "ecurie_pro_monthly", ANNUAL: "ecurie_pro_annual" },
};

let configured = false;

/**
 * Configure le SDK une seule fois au démarrage. No-op si la clé API pour la
 * plateforme courante n'est pas encore renseignée (.env) — tant que le projet
 * RevenueCat et les produits store ne sont pas créés, isAvailable() restera
 * false et le reste de l'app doit se comporter comme si l'achat n'était pas
 * disponible plutôt que de planter.
 */
export function configurePurchases(): void {
  if (configured || !Purchases) return;
  const apiKey =
    Platform.OS === "ios"
      ? process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY
      : process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY;
  if (!apiKey) return;
  // Les clés "test_" (Preview/Simulated Store) ne sont utilisables que dans
  // Expo Go. Le SDK natif RevenueCat fait un fatalError volontaire s'il en
  // détecte une dans un build standalone (TestFlight/App Store) — cf. crash
  // Configuration.checkForSimulatedStoreAPIKeyInRelease du 2026-07-04. Tant
  // que les vraies clés appl_/goog_ n'existent pas, on reste en simulation
  // locale hors Expo Go plutôt que de planter.
  if (apiKey.startsWith("test_") && !isExpoGo) return;

  try {
    Purchases.configure({ apiKey });
    configured = true;
  } catch (e) {
    // Sans ce catch, un échec natif ici (clé invalide, SDK non initialisable)
    // laissait `configured` à false silencieusement — le reste de l'app se
    // rabat alors sur la simulation locale (startTrial), qui n'ouvre jamais
    // le vrai écran d'achat Apple : symptôme "je clique sur s'abonner, ça
    // repart direct, pas de vrai abonnement" (cf. audit du 2026-09-09), sans
    // aucun indice de ce qui a réellement échoué.
    console.warn("[revenuecat] configure() échoué — achats indisponibles pour cette session", e);
  }
}

export function isPurchasesAvailable(): boolean {
  return configured;
}

/** Lie l'utilisateur RevenueCat à l'utilisateur Supabase — à appeler dès
 * qu'une session existe, pour que le webhook RevenueCat (app_user_id) puisse
 * retrouver le bon rider_profile côté backend. */
export async function loginRevenueCat(supabaseUserId: string): Promise<void> {
  if (!configured || !Purchases) return;
  await Purchases.logIn(supabaseUserId);
}

export async function logoutRevenueCat(): Promise<void> {
  if (!configured || !Purchases) return;
  await Purchases.logOut();
}

export async function getSubscriptionPackage(period: BillingPeriod, plan: Plan = "premium"): Promise<PurchasesPackage | null> {
  if (!configured || !Purchases) return null;
  const offerings = await Purchases.getOfferings();
  // Pro : son offre dédiée, à défaut l'offre courante (si les packages Pro y
  // ont été ajoutés).
  const offering = plan === "pro" ? offerings.all[PRO_OFFERING_ID] ?? offerings.current : offerings.current;
  if (!offering) return null;
  return offering.availablePackages.find((p) => p.identifier === PACKAGE_IDENTIFIER[plan][period]) ?? null;
}

/** Formule (mensuelle/annuelle) d'un produit du store, retrouvée en le
 * comparant aux produits de l'offre courante — indépendant de la façon dont
 * les identifiants de produit sont nommés dans App Store Connect. */
export async function billingPeriodOfProduct(productId: string): Promise<BillingPeriod | null> {
  for (const plan of ["premium", "pro"] as const) {
    for (const period of ["MONTHLY", "ANNUAL"] as const) {
      const pkg = await getSubscriptionPackage(period, plan).catch(() => null);
      if (pkg?.product.identifier === productId) return period;
    }
  }
  return null;
}

/**
 * Vérifie si le compte courant peut réellement bénéficier de l'essai gratuit
 * promis par le paywall (cf. PaywallView) — deux conditions distinctes,
 * toutes deux nécessaires :
 * 1. Le produit lui-même doit avoir une offre d'introduction configurée côté
 *    store (`product.introPrice`) : si l'offre d'essai n'existe pas dans App
 *    Store Connect / Play Console pour ce produit, personne ne l'aura jamais,
 *    quel que soit le compte.
 * 2. CE compte doit encore y être éligible : Apple n'accorde l'essai gratuit
 *    qu'une fois par groupe d'abonnement et par compte (family sharing
 *    compris) — un testeur sandbox réutilisé, ou un abonné qui revient après
 *    résiliation, est facturé immédiatement sans qu'aucun bug ne soit en
 *    cause côté app.
 * `null` = indéterminé (RevenueCat pas encore configuré, offering introuvable,
 * erreur réseau/store) : ne PAS l'interpréter comme une confirmation
 * d'éligibilité — seul `true` en est une (cf. PaywallView, qui n'affiche
 * l'essai que sur un `true`). `false` est en revanche une
 * confirmation négative fiable (offre absente du produit, ou compte non
 * éligible côté Apple) et doit systématiquement faire disparaître la promesse
 * d'essai gratuit de l'UI, pour ne jamais facturer quelqu'un à qui l'app
 * venait d'annoncer "1 mois gratuit".
 */
export async function isTrialEligible(period: BillingPeriod, plan: Plan = "premium"): Promise<boolean | null> {
  if (!configured || !Purchases) return null;
  try {
    const pkg = await getSubscriptionPackage(period, plan);
    if (!pkg || !pkg.product.introPrice) return false;

    if (Platform.OS !== "ios") {
      // Android (Play Billing) : la présence de `introPrice` est le seul
      // signal disponible côté RevenueCat pour ce SDK — pas d'appel
      // d'éligibilité par compte équivalent à iOS.
      return true;
    }

    const statusEnum = purchasesModule?.INTRO_ELIGIBILITY_STATUS;
    if (!statusEnum) return null;
    const eligibility = await Purchases.checkTrialOrIntroductoryPriceEligibility([pkg.product.identifier]);
    return eligibility[pkg.product.identifier]?.status === statusEnum.INTRO_ELIGIBILITY_STATUS_ELIGIBLE;
  } catch {
    // Best-effort : une erreur réseau/store ne doit pas faire planter le
    // paywall — l'appelant traite `null` comme "ne pas promettre l'essai".
    return null;
  }
}

/** Ce que le paywall affiche pour une fréquence : tout vient du store quand
 * il répond (prix localisé, durée réelle de l'essai), jamais d'une constante. */
export type PaywallPlanInfo = {
  price: number;
  priceString: string;
  /** Devise facturée par le store (EUR, USD…), pour la mise en forme et le
   * diagnostic (cf. événement paywall_viewed). */
  currencyCode: string | null;
  /** Pays de la boutique du compte Apple/Google (FRA, USA…) : explique la
   * devise affichée (diagnostic, cf. paywall_viewed). */
  storefrontCountry: string | null;
  pricePerMonthString: string | null;
  /** true = essai confirmé ; false = pas d'essai ; null = indéterminé, à
   * traiter comme « pas d'essai » (on ne promet que ce qui est confirmé). */
  trialEligible: boolean | null;
  /** Une offre d'essai gratuit est configurée sur ce produit dans le store
   * (diagnostic : distingue « pas d'essai configuré » de « essai déjà
   * utilisé par ce compte », cf. paywall_viewed). */
  hasFreeTrialOffer: boolean;
  trialUnit: string | null;
  trialCount: number | null;
};

export type PaywallOffer = Partial<Record<BillingPeriod, PaywallPlanInfo>>;

/** Pays de la boutique du compte (ex. "FRA"), `null` si indisponible. */
export async function getStorefrontCountry(): Promise<string | null> {
  if (!configured || !Purchases) return null;
  return Purchases.getStorefront()
    .then((s) => s?.countryCode ?? null)
    .catch(() => null);
}

/** Prix d'un package mis en forme en français, à partir du MONTANT et de la
 * DEVISE du même objet StoreKit — jamais l'un de l'un, l'autre d'ailleurs :
 * c'est cet objet, précisément, que l'OS facture à l'achat, donc c'est ce que
 * l'app doit montrer pour que prix affiché et prix facturé soient TOUJOURS
 * identiques, quel que soit l'environnement (test ou réel). Le pays de la
 * boutique (storefrontCurrency) reste un diagnostic à part (cf.
 * paywall_viewed) : il n'entre plus dans le calcul du prix affiché depuis
 * qu'on a repéré le risque — devise du pays de la boutique appliquée à un
 * montant qui, lui, restait celui d'une AUTRE devise si les deux
 * venaient à diverger — d'afficher un prix qui ne serait pas celui
 * réellement facturé (cf. remontée du 2026-09-28). */
export function storePriceString(pkg: PurchasesPackage, period: BillingPeriod): string {
  if (FORCE_EUR_PRICES) return FALLBACK_PRICE[period].priceString;
  return formatStorePrice(pkg.product.price, pkg.product.currencyCode) ?? pkg.product.priceString;
}

/** Charge les deux formules en un seul passage (offerings + éligibilité).
 * `{}` si RevenueCat n'est pas disponible — l'appelant retombe alors sur ses
 * prix de repli et ne promet aucun essai. */
export async function loadPaywallOffer(plan: Plan = "premium"): Promise<PaywallOffer> {
  if (!configured || !Purchases) return {};
  const storefrontCountry = await getStorefrontCountry();
  const periods: BillingPeriod[] = ["MONTHLY", "ANNUAL"];
  const entries = await Promise.all(
    periods.map(async (period): Promise<[BillingPeriod, PaywallPlanInfo] | null> => {
      try {
        const pkg = await getSubscriptionPackage(period, plan);
        if (!pkg) return null;
        const intro = pkg.product.introPrice;
        const isFreeTrial = !!intro && intro.price === 0;
        const { currencyCode } = pkg.product;
        // Prix affiché : euros fixes (FORCE_EUR_PRICES) ou celui du store.
        const forceEur = FORCE_EUR_PRICES && plan === "premium";
        const price = forceEur ? FALLBACK_PRICE[period].price : pkg.product.price;
        const shownCurrency = forceEur ? "EUR" : currencyCode;
        return [
          period,
          {
            price,
            priceString: plan === "premium" ? storePriceString(pkg, period) : formatStorePrice(pkg.product.price, pkg.product.currencyCode) ?? pkg.product.priceString,
            currencyCode: currencyCode ?? null,
            storefrontCountry,
            // Équivalent mensuel arrondi au centime inférieur, comme le fait le
            // SDK (39,99 € / 12 → 3,33 €).
            pricePerMonthString:
              formatStorePrice(period === "ANNUAL" ? Math.floor((price / 12) * 100) / 100 : price, shownCurrency) ??
              pkg.product.pricePerMonthString ??
              null,
            trialEligible: isFreeTrial ? await isTrialEligible(period, plan) : false,
            hasFreeTrialOffer: isFreeTrial,
            trialUnit: isFreeTrial ? intro.periodUnit : null,
            trialCount: isFreeTrial ? intro.periodNumberOfUnits : null,
          },
        ];
      } catch {
        return null;
      }
    })
  );
  return Object.fromEntries(entries.filter((e): e is [BillingPeriod, PaywallPlanInfo] => e !== null));
}

/** Offering Premium courante : son identifiant (analytics : standard ou
 * promo) et ses métadonnées (promo pilotée à distance, cf.
 * subscription/offeringPromo.ts). `null` si RevenueCat ne répond pas. */
export async function loadCurrentOfferingInfo(): Promise<{ id: string; metadata: unknown } | null> {
  if (!configured || !Purchases) return null;
  try {
    const offering = (await Purchases.getOfferings()).current;
    return offering ? { id: offering.identifier, metadata: offering.metadata ?? null } : null;
  } catch {
    return null;
  }
}

/** Ouvre la gestion d'abonnement du store (changer de formule, résilier).
 * Repli sur l'URL publique si le SDK n'est pas disponible. */
export async function openManageSubscriptions(): Promise<void> {
  if (configured && Purchases) {
    try {
      await Purchases.showManageSubscriptions();
      return;
    } catch {
      // repli ci-dessous
    }
  }
  const url =
    Platform.OS === "ios"
      ? "https://apps.apple.com/account/subscriptions"
      : "https://play.google.com/store/account/subscriptions";
  await Linking.openURL(url).catch(() => {});
}

export { Purchases };
