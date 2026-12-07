import { describe, expect, it } from "vitest";
import { formatRating, ratingFromLookup, showsStoreRating } from "./storeRatingLogic";

const lookup = (averageUserRating: unknown, userRatingCount: unknown) => ({ results: [{ averageUserRating, userRatingCount }] });

describe("ratingFromLookup", () => {
  it("lit la note et le nombre d'avis", () => {
    expect(ratingFromLookup(lookup(5, 15))).toEqual({ average: 5, count: 15 });
  });
  it("rien sous 4,5 ou sous 10 notes : pas de preuve sociale qui dessert", () => {
    expect(ratingFromLookup(lookup(4.4, 50))).toBeNull();
    expect(ratingFromLookup(lookup(5, 9))).toBeNull();
  });
  it("réponse vide ou inattendue : rien", () => {
    expect(ratingFromLookup({ results: [] })).toBeNull();
    expect(ratingFromLookup(null)).toBeNull();
    expect(ratingFromLookup(lookup("5", "15"))).toBeNull();
  });
});

describe("formatRating", () => {
  it("une décimale, jamais arrondie vers le haut", () => {
    expect(formatRating(5, "fr")).toBe("5,0");
    expect(formatRating(4.86, "fr")).toBe("4,8");
    expect(formatRating(4.86, "en")).toBe("4.8");
  });
});

describe("showsStoreRating", () => {
  it("note de l'App Store : sur iPhone seulement, jamais dans l'app Android", () => {
    expect(showsStoreRating("ios")).toBe(true);
    expect(showsStoreRating("android")).toBe(false);
  });
});
