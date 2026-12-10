/**
 * Promo pilotée à distance par les métadonnées de l'offering RevenueCat
 * courante (Product catalog → Offerings → Metadata), par exemple :
 *
 *   {"theme":"noel","promo_code":"NOEL","ends_at":"2026-12-31T23:59:00+01:00",
 *    "currency":"EUR","promo_price":24.99,"reference_price":39.99,
 *    "trial_first":true}
 *
 * Les métadonnées ne portent que des DONNÉES : tous les textes passent par
 * t(). Le code est celui d'une « Remise sur l'abonnement » créée dans /admin
 * et dans App Store Connect : c'est la feuille d'Apple qui affiche le prix
 * remisé et facture (cf. docs/prix-et-offres-noel-2026.md).
 *
 * Règles (logique pure, testée) :
 * - le bandeau disparaît à `ends_at` sur l'appareil, même si l'offering n'a
 *   pas été rebasculée à temps ;
 * - les montants ne s'affichent que si le prix annuel renvoyé par le store
 *   est exactement `reference_price` dans la devise `currency` : un autre
 *   pays, une autre devise ou un prix changé entre-temps ne voient aucun
 *   montant (jamais un prix qui ne serait pas celui facturé). Le prix de
 *   référence affiché est le texte du store, et `reference_price` doit être
 *   le prix le plus bas des 30 jours précédents (art. L112-1-1 du Code de la
 *   consommation) ;
 * - iOS seulement par défaut : le code est un code d'offre App Store, qui
 *   n'existe pas sur Google Play (vu le 07/12 : « Obtenir l'offre » échouait
 *   sur Android). Android ne voit la promo que si les métadonnées portent
 *   `"platforms": ["ios", "android"]` avec un code créé aussi chez Google ;
 * - `trial_first: true` seulement si le code d'offre a été créé dans App
 *   Store Connect avec « l'offre d'introduction d'abord » (réglage figé à la
 *   création, que l'app ne peut pas lire) : sans lui, aucun essai n'est
 *   annoncé sur l'écran de l'offre.
 */
import { formatStorePrice } from "./paywallLogic";
import { t } from "@/i18n";

/** `first_year` : l'offre de bienvenue (première année à prix réduit),
 * montrée une fois à qui choisit la version gratuite (décision du 2026-12-09). */
export type PromoTheme = "noel" | "first_year" | "generic";

export function promoThemeLabel(theme: PromoTheme): string {
  return theme === "noel" ? t("Offre de Noël") : theme === "first_year" ? t("Offre de bienvenue") : t("Offre limitée");
}

export type OfferingPromo = {
  theme: PromoTheme;
  code: string;
  endsAt: Date;
  amounts: { currency: string; promoPrice: number; referencePrice: number } | null;
  /** Le code donne d'abord l'essai gratuit, puis la remise. */
  trialFirst: boolean;
};

export type PromoBannerState = {
  theme: PromoTheme;
  code: string;
  endsAt: Date;
  /** Jours entamés restants jusqu'à la fin (1 = dernier jour). */
  daysLeft: number;
  /** Montants vérifiés contre le store, sinon null (bandeau sans montant). */
  amounts: { promo: string; reference: string } | null;
  trialFirst: boolean;
};

/** Lettres, chiffres, tirets : un code qu'on peut afficher et saisir. */
const CODE_PATTERN = /^[A-Z0-9-]{2,30}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

function finiteNumber(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null;
}

export type PromoPlatform = "ios" | "android";

export function parseOfferingPromo(metadata: unknown, platform: PromoPlatform = "ios"): OfferingPromo | null {
  if (!metadata || typeof metadata !== "object") return null;
  const m = metadata as Record<string, unknown>;
  const platforms = Array.isArray(m.platforms) ? m.platforms : ["ios"];
  if (!platforms.includes(platform)) return null;
  const code = typeof m.promo_code === "string" ? m.promo_code.trim().toUpperCase() : "";
  if (!CODE_PATTERN.test(code)) return null;
  if (typeof m.ends_at !== "string") return null;
  const endsAt = new Date(m.ends_at);
  if (Number.isNaN(endsAt.getTime())) return null;

  const promoPrice = finiteNumber(m.promo_price);
  const referencePrice = finiteNumber(m.reference_price);
  const currency = typeof m.currency === "string" && /^[A-Z]{3}$/.test(m.currency) ? m.currency : null;
  const amounts =
    promoPrice !== null && referencePrice !== null && currency && promoPrice < referencePrice
      ? { currency, promoPrice, referencePrice }
      : null;

  const theme: PromoTheme = m.theme === "noel" ? "noel" : m.theme === "first_year" ? "first_year" : "generic";
  return { theme, code, endsAt, amounts, trialFirst: m.trial_first === true };
}

export function promoBannerState(
  promo: OfferingPromo | null,
  annual: { price: number; currencyCode: string | null; priceString: string } | undefined,
  now: Date = new Date()
): PromoBannerState | null {
  if (!promo) return null;
  const remaining = promo.endsAt.getTime() - now.getTime();
  if (remaining <= 0) return null;

  let amounts: PromoBannerState["amounts"] = null;
  const a = promo.amounts;
  // Comparaison au centime : le store renvoie parfois 39.990000000000002.
  if (a && annual && annual.currencyCode === a.currency && Math.round(annual.price * 100) === Math.round(a.referencePrice * 100)) {
    const promoString = formatStorePrice(a.promoPrice, a.currency);
    if (promoString) amounts = { promo: promoString, reference: annual.priceString };
  }

  return {
    theme: promo.theme,
    code: promo.code,
    endsAt: promo.endsAt,
    daysLeft: Math.ceil(remaining / DAY_MS),
    amounts,
    trialFirst: promo.trialFirst,
  };
}

/** Offre proposée une seule fois quand on choisit la version gratuite à la
 * fin de l'onboarding : seulement avec une promo en cours dont les montants
 * sont vérifiés, pour que ses conditions (prix, durée, renouvellement) soient
 * lisibles à côté du bouton (règle 3.1.2). */
export function shouldShowExitOffer(input: { banner: PromoBannerState | null; alreadyShown: boolean }): boolean {
  return !input.alreadyShown && !!input.banner?.amounts;
}

/** Bandeau de promo du paywall : jamais l'offre de bienvenue, réservée à
 * l'écran d'offre montré une fois après « Continuer gratuitement » — sinon
 * elle deviendrait une remise permanente. Jamais sans montants vérifiés
 * contre le prix du store (autre devise, prix changé) : l'écran d'offre qu'il
 * ouvre n'afficherait aucun prix près du bouton (règle 3.1.2). */
export function paywallPromoBanner<B extends PromoBannerState | null | undefined>(banner: B): B | null {
  if (banner === undefined) return banner;
  return banner && banner.theme !== "first_year" && banner.amounts ? banner : null;
}
