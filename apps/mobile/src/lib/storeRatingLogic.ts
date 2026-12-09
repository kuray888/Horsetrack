import type { Lang } from "@/i18n";
/**
 * Preuve sociale (décision du 2026-11-29) : la note RÉELLE de l'app sur
 * l'App Store, lue en direct dans l'API publique d'Apple (iTunes Lookup),
 * jamais écrite en dur — un chiffre figé deviendrait faux (règles
 * App Store : jamais d'avis ni de chiffres inventés). Logique pure testée
 * (storeRating.test.ts) ; mise en cache 24 h sur l'appareil.
 *
 * Affichée seulement si elle est flatteuse ET significative : au moins
 * 4,5 et 10 notes. En dessous, rien (pas de « 3,9 » qui ferait fuir).
 */

export const APP_STORE_ID = "6786889092";
export const LOOKUP_URL = `https://itunes.apple.com/lookup?id=${APP_STORE_ID}&country=fr`;
export const MIN_RATING = 4.5;
export const MIN_COUNT = 10;

export type StoreRating = { average: number; count: number };

/** Extrait la note d'une réponse iTunes Lookup ; null si absente ou trop faible. */
export function ratingFromLookup(json: unknown): StoreRating | null {
  const r = (json as { results?: { averageUserRating?: unknown; userRatingCount?: unknown }[] } | null)?.results?.[0];
  const average = typeof r?.averageUserRating === "number" ? r.averageUserRating : NaN;
  const count = typeof r?.userRatingCount === "number" ? r.userRatingCount : NaN;
  if (!(average >= MIN_RATING) || !(count >= MIN_COUNT) || average > 5) return null;
  return { average, count };
}

/** « 5,0 » / « 4,8 » (une décimale, virgule en français). */
export function formatRating(average: number, lang: Lang): string {
  const s = (Math.floor(average * 10) / 10).toFixed(1);
  return lang === "en" ? s : s.replace(".", ",");
}


/** La note vient de l'App Store : l'afficher dans l'app Android serait hors
 * sujet (et Google n'en a pas encore). */
export function showsStoreRating(platform: string): boolean {
  return platform === "ios";
}
