import { describe, expect, it } from "vitest";
import { parseOfferingPromo, paywallPromoBanner, promoBannerState, promoThemeLabel, shouldShowExitOffer } from "./offeringPromo";

const META = {
  theme: "noel",
  promo_code: "noel",
  ends_at: "2026-12-31T23:59:00+01:00",
  currency: "EUR",
  promo_price: 24.99,
  reference_price: 39.99,
};

const ANNUAL_FR = { price: 39.99, currencyCode: "EUR", priceString: "39,99 €" };
const NOW = new Date("2026-12-01T10:00:00+01:00");
const plain = (s: string | undefined) => s?.replace(/\s/g, " ");

describe("parseOfferingPromo", () => {
  it("lit les métadonnées de l'offering, code en majuscules", () => {
    const promo = parseOfferingPromo(META);
    expect(promo?.theme).toBe("noel");
    expect(promo?.code).toBe("NOEL");
    expect(promo?.endsAt.toISOString()).toBe("2026-12-31T22:59:00.000Z");
    expect(promo?.amounts).toEqual({ currency: "EUR", promoPrice: 24.99, referencePrice: 39.99 });
  });

  it("refuse une promo sans code, sans date de fin ou avec une date illisible", () => {
    expect(parseOfferingPromo(null)).toBeNull();
    expect(parseOfferingPromo({})).toBeNull();
    expect(parseOfferingPromo({ ...META, promo_code: "" })).toBeNull();
    expect(parseOfferingPromo({ ...META, ends_at: undefined })).toBeNull();
    expect(parseOfferingPromo({ ...META, ends_at: "bientôt" })).toBeNull();
  });

  it("un code au format inattendu est refusé (jamais affiché tel quel)", () => {
    expect(parseOfferingPromo({ ...META, promo_code: "NOËL <b>" })).toBeNull();
  });

  it("essai d'abord seulement si les métadonnées le disent (réglage du code d'offre invisible pour l'app)", () => {
    expect(parseOfferingPromo(META)?.trialFirst).toBe(false);
    expect(parseOfferingPromo({ ...META, trial_first: true })?.trialFirst).toBe(true);
    expect(parseOfferingPromo({ ...META, trial_first: "oui" })?.trialFirst).toBe(false);
    expect(promoBannerState(parseOfferingPromo({ ...META, trial_first: true }), ANNUAL_FR, NOW)?.trialFirst).toBe(true);
  });

  it("thème inconnu : promo générique", () => {
    expect(parseOfferingPromo({ ...META, theme: "paques" })?.theme).toBe("generic");
  });

  it("montants incomplets ou incohérents : promo sans montant", () => {
    expect(parseOfferingPromo({ ...META, promo_price: undefined })?.amounts).toBeNull();
    expect(parseOfferingPromo({ ...META, promo_price: 45 })?.amounts).toBeNull();
    expect(parseOfferingPromo({ ...META, currency: 3 })?.amounts).toBeNull();
  });
});

describe("promoBannerState", () => {
  const promo = parseOfferingPromo(META)!;

  it("affiche les montants quand le prix du store est bien le prix de référence", () => {
    const state = promoBannerState(promo, ANNUAL_FR, NOW);
    expect(plain(state?.amounts?.promo)).toBe("24,99 €");
    expect(state?.amounts?.reference).toBe("39,99 €");
    expect(state?.daysLeft).toBe(31);
  });

  it("autre devise ou autre prix (autre pays, prix changé) : aucun montant", () => {
    expect(promoBannerState(promo, { price: 34.99, currencyCode: "USD", priceString: "$34.99" }, NOW)?.amounts).toBeNull();
    expect(promoBannerState(promo, { ...ANNUAL_FR, price: 49.99, priceString: "49,99 €" }, NOW)?.amounts).toBeNull();
  });

  it("prix du store absents : bandeau sans montant", () => {
    const state = promoBannerState(promo, undefined, NOW);
    expect(state).not.toBeNull();
    expect(state?.amounts).toBeNull();
  });

  it("disparaît à la date de fin, même si l'offering n'a pas été rebasculée", () => {
    expect(promoBannerState(promo, ANNUAL_FR, new Date("2026-12-31T23:59:00+01:00"))).toBeNull();
    expect(promoBannerState(promo, ANNUAL_FR, new Date("2027-01-02T10:00:00+01:00"))).toBeNull();
  });

  it("compte les jours restants à la vraie date de fin (dernier jour = 1)", () => {
    expect(promoBannerState(promo, ANNUAL_FR, new Date("2026-12-31T09:00:00+01:00"))?.daysLeft).toBe(1);
    expect(promoBannerState(promo, ANNUAL_FR, new Date("2026-12-29T09:00:00+01:00"))?.daysLeft).toBe(3);
  });
});

describe("shouldShowExitOffer", () => {
  const promo = parseOfferingPromo(META)!;
  const banner = promoBannerState(promo, ANNUAL_FR, NOW);

  it("une seule fois, avec une promo en cours et ses montants vérifiés", () => {
    expect(shouldShowExitOffer({ banner, alreadyShown: false })).toBe(true);
    expect(shouldShowExitOffer({ banner, alreadyShown: true })).toBe(false);
  });

  it("jamais sans promo, ni sans montants (les conditions doivent être lisibles)", () => {
    expect(shouldShowExitOffer({ banner: null, alreadyShown: false })).toBe(false);
    expect(shouldShowExitOffer({ banner: { ...banner!, amounts: null }, alreadyShown: false })).toBe(false);
  });
});

describe("parseOfferingPromo selon la plateforme", () => {
  it("iOS : la promo s'applique (code d'offre App Store)", () => {
    expect(parseOfferingPromo(META, "ios")).not.toBeNull();
  });

  it("Android : aucune promo par défaut, le code NOEL n'existe pas sur Google Play", () => {
    expect(parseOfferingPromo(META, "android")).toBeNull();
  });

  it("Android : seulement si les métadonnées le déclarent", () => {
    expect(parseOfferingPromo({ ...META, platforms: ["ios", "android"] }, "android")).not.toBeNull();
    expect(parseOfferingPromo({ ...META, platforms: ["ios"] }, "android")).toBeNull();
  });
});

describe("offre de bienvenue : la première année à moitié prix (à la sortie gratuite)", () => {
  it("le thème « first_year » est reconnu, avec son libellé propre", () => {
    const p = parseOfferingPromo({ theme: "first_year", promo_code: "BIENVENUE", ends_at: "2027-12-31T23:59:00+01:00", currency: "EUR", promo_price: 24.99, reference_price: 49.99 });
    expect(p?.theme).toBe("first_year");
    expect(promoThemeLabel("first_year")).toBe("Offre de bienvenue");
    expect(promoThemeLabel("noel")).toBe("Offre de Noël");
    expect(promoThemeLabel("generic")).toBe("Offre limitée");
  });
});

describe("offre de bienvenue : jamais en bandeau du paywall, seulement après un refus", () => {
  const base = { code: "BIENVENUE", endsAt: new Date(2027, 11, 31), daysLeft: 200, amounts: { promo: "24,99 €", reference: "49,99 €" }, trialFirst: false };
  it("le bandeau du paywall montre Noël ou une offre limitée, pas l'offre de bienvenue", () => {
    expect(paywallPromoBanner({ ...base, theme: "first_year" })).toBeNull();
    expect(paywallPromoBanner({ ...base, theme: "noel" })?.theme).toBe("noel");
    expect(paywallPromoBanner(null)).toBeNull();
    expect(paywallPromoBanner(undefined)).toBeUndefined();
  });
  it("sans montants vérifiés, pas de bandeau : le prix doit être lisible près du bouton (3.1.2)", () => {
    expect(paywallPromoBanner({ ...base, theme: "noel", amounts: null })).toBeNull();
  });
  it("l'écran d'offre à la sortie gratuite la montre, une fois", () => {
    expect(shouldShowExitOffer({ banner: { ...base, theme: "first_year" }, alreadyShown: false })).toBe(true);
  });
});
