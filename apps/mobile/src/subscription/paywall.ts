import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { router } from "expo-router";
import { isPurchasesAvailable, loadCurrentOfferingInfo, loadPaywallOffer, type PaywallOffer, type Plan } from "@/lib/revenuecat";
import { track } from "@/lib/analytics";
import type { PaywallPlacement } from "./paywallLogic";

/**
 * Ouvre le paywall de l'app en lui passant son contexte (`from`), qui pilote
 * le titre et l'ordre des bénéfices (cf. paywallLogic.paywallCopy) et la
 * propriété `placement` des événements analytics. Point d'entrée unique :
 * plus aucun `router.push("/paywall")` nu dans l'app.
 */
export function openPaywall(placement: PaywallPlacement, extra: { feature?: string; horseId?: string } = {}): void {
  router.push({
    pathname: "/paywall",
    params: { from: placement, ...(extra.horseId ? { horseId: extra.horseId } : {}), ...(extra.feature ? { feature: extra.feature } : {}) },
  });
  if (extra.feature) track("locked_feature_tapped", { feature: extra.feature, placement });
}

const OFFER_TIMEOUT_MS = 6000;

/** Offre de repli en développement sans RevenueCat : reflète la simulation
 * locale d'essai d'1 mois (cf. useSubscribeFlow, __DEV__ uniquement) pour
 * pouvoir relire le paywall complet dans Expo Go. */
const DEV_OFFER: PaywallOffer = {
  MONTHLY: { price: 6.99, priceString: "6,99 €", currencyCode: "EUR", storefrontCountry: "FRA", pricePerMonthString: "6,99 €", trialEligible: true, hasFreeTrialOffer: true, trialUnit: "MONTH", trialCount: 1 },
  ANNUAL: { price: 49.99, priceString: "49,99 €", currencyCode: "EUR", storefrontCountry: "FRA", pricePerMonthString: "4,16 €", trialEligible: true, hasFreeTrialOffer: true, trialUnit: "MONTH", trialCount: 1 },
};

/** Une offre en cache par formule (Premium, Écurie Pro). */
const cached: Partial<Record<Plan, Promise<PaywallOffer>>> = {};

function fetchOffer(plan: Plan): Promise<PaywallOffer> {
  if (!isPurchasesAvailable()) return Promise.resolve(__DEV__ && plan === "premium" ? DEV_OFFER : {});
  const timeout = new Promise<PaywallOffer>((resolve) => setTimeout(() => resolve({}), OFFER_TIMEOUT_MS));
  return Promise.race([loadPaywallOffer(plan).catch(() => ({})), timeout]);
}

/** Relit l'offre au prochain affichage — à appeler après un achat, une
 * restauration ou un changement de compte (l'éligibilité à l'essai change). */
export function invalidatePaywallOffer(): void {
  delete cached.premium;
  delete cached.pro;
  cachedOfferingInfo = null;
}

type OfferingInfo = { id: string; metadata: unknown } | null;

/** Promo de démonstration, en développement seulement
 * (EXPO_PUBLIC_DEV_PROMO=1) : relire le bandeau et l'offre de fermeture dans
 * Expo Go ou sur simulateur, même avec RevenueCat configuré. Fin dans 10
 * jours. */
function devOfferingInfo(): OfferingInfo {
  if (!__DEV__ || process.env.EXPO_PUBLIC_DEV_PROMO !== "1") return null;
  return {
    id: "dev-promo",
    metadata: {
      theme: "noel",
      promo_code: "NOEL",
      ends_at: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString(),
      currency: "EUR",
      promo_price: 24.99,
      reference_price: 49.99,
    },
  };
}

let cachedOfferingInfo: Promise<OfferingInfo> | null = null;

function getOfferingInfo(): Promise<OfferingInfo> {
  if (!cachedOfferingInfo) {
    const dev = devOfferingInfo();
    const pending: Promise<OfferingInfo> = dev
      ? Promise.resolve(dev)
      : isPurchasesAvailable()
      ? Promise.race([
          loadCurrentOfferingInfo(),
          new Promise<OfferingInfo>((resolve) => setTimeout(() => resolve(null), OFFER_TIMEOUT_MS)),
        ])
      : Promise.resolve(null);
    const chained = pending.then((info) => {
      // Comme l'offre : un échec n'est pas gardé en cache.
      if (!info && cachedOfferingInfo === chained) cachedOfferingInfo = null;
      return info;
    });
    cachedOfferingInfo = chained;
  }
  return cachedOfferingInfo;
}

/** Offering courante (identifiant et métadonnées) : `undefined` tant qu'elle
 * charge, `null` si indisponible. */
export function useOfferingInfo(): OfferingInfo | undefined {
  const [info, setInfo] = useState<OfferingInfo | undefined>(undefined);
  useEffect(() => {
    let cancelled = false;
    getOfferingInfo().then((i) => {
      if (!cancelled) setInfo(i);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return info;
}

// L'offre reste en cache pour toute la durée du process JS (cf. `cached`
// ci-dessus), donc jusqu'ici seulement invalidée par un événement précis
// (connexion/achat/restauration). Un changement fait EN DEHORS de l'app —
// pays du compte Apple modifié dans Réglages, changement de compte sandbox —
// ne déclenche aucun de ces événements : le paywall pouvait alors garder un
// prix/une devise périmés tant que l'app restait en mémoire (repéré : prix
// affiché en $ alors que la fiche d'achat Apple, elle, interroge le store à
// chaque fois et affichait correctement le prix en €) — cf. la remontée du
// 2026-09-27. On invalide donc aussi à chaque retour au premier plan —
// RevenueCat garde son propre cache léger côté SDK, ce n'est jamais un
// aller-retour réseau à vide.
// Seulement au retour depuis l'arrière-plan : une fenêtre système (permission
// des notifications à l'onboarding, Face ID) fait passer l'app par
// « inactive » sans qu'elle ait quitté l'écran, et viderait sinon l'offre
// préchargée juste avant le paywall.
let lastAppState = AppState.currentState;
AppState.addEventListener("change", (next) => {
  if (next === "active" && lastAppState === "background") invalidatePaywallOffer();
  lastAppState = next;
});

/** Charge l'offre (prix, essai, promo) en avance, pour que le paywall
 * s'ouvre avec ses prix au lieu de squelettes : appelé quelques écrans avant
 * le paywall d'onboarding, et au démarrage d'un compte gratuit. Sans effet si
 * elle est déjà en cache ; un échec n'est pas gardé (cf. getOffer). */
export function preloadPaywallOffer(): void {
  void getOffer("premium");
  void getOfferingInfo();
}

function getOffer(plan: Plan): Promise<PaywallOffer> {
  let pending = cached[plan];
  if (!pending) {
    pending = fetchOffer(plan).then((offer) => {
      // Un résultat vide (réseau, store muet) n'est pas mis en cache : on
      // retentera au prochain affichage plutôt que de rester sans prix réels.
      if (Object.keys(offer).length === 0) delete cached[plan];
      return offer;
    });
    cached[plan] = pending;
  }
  return pending;
}

/** `undefined` tant que l'offre charge (l'UI n'affiche alors ni prix
 * définitif ni promesse d'essai), puis l'offre — éventuellement vide.
 * `retry` relance le chargement (offre vide : store injoignable). */
export function usePaywallOfferState(plan: Plan = "premium"): { offer: PaywallOffer | undefined; retry: () => void } {
  const [offer, setOffer] = useState<PaywallOffer | undefined>(undefined);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    let retry: ReturnType<typeof setTimeout> | null = null;
    getOffer(plan).then((o) => {
      if (cancelled) return;
      setOffer(o);
      // Monté avant la configuration de RevenueCat (premier écran au
      // démarrage, cf. SubscriptionProvider.refresh) : une seconde lecture un
      // peu plus tard, sinon un verrou resterait sur « Découvrir Premium »
      // alors que l'essai est disponible.
      if (Object.keys(o).length === 0 && !isPurchasesAvailable()) {
        retry = setTimeout(() => {
          getOffer(plan).then((again) => {
            if (!cancelled) setOffer(again);
          });
        }, 2000);
      }
    });
    return () => {
      cancelled = true;
      if (retry) clearTimeout(retry);
    };
  }, [attempt, plan]);
  return {
    offer,
    retry: () => {
      invalidatePaywallOffer();
      setOffer(undefined);
      setAttempt((n) => n + 1);
    },
  };
}

export function usePaywallOffer(): PaywallOffer | undefined {
  return usePaywallOfferState().offer;
}

/** L'essai gratuit est-il CONFIRMÉ pour ce compte (formule annuelle, celle
 * présélectionnée) ? Pour les libellés des verrous (<Locked>) : « Essayer
 * gratuitement » seulement si c'est vrai, sinon un libellé neutre. */
export function useTrialConfirmed(): boolean {
  const offer = usePaywallOffer();
  return offer?.ANNUAL?.trialEligible === true;
}
