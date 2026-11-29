import { Image } from "react-native";
import { wrappedSlides, type WrappedSlide } from "@/review/wrapped";
import type { YearReview } from "@/review/yearReview";

/**
 * Données de démonstration du Wrapped, pour vérifier chaque écran sur le
 * simulateur sans compte rempli (même principe que devOfferingInfo de
 * subscription/paywall.ts). Jamais actif dans un build : seulement en
 * développement ET avec EXPO_PUBLIC_DEV_WRAPPED=1 (« full ») ou =sparse
 * (année peu remplie).
 */
export function devWrappedInput(year: number): { name: string; review: YearReview; slides: WrappedSlide[] } | null {
  if (!__DEV__) return null;
  const mode = process.env.EXPO_PUBLIC_DEV_WRAPPED;
  if (mode !== "1" && mode !== "sparse") return null;
  const full = mode === "1";
  const review: YearReview = {
    year,
    sessions: full ? 142 : 6,
    hours: full ? 131 : 5,
    km: full ? 486 : 0,
    favoriteActivity: full ? "dressage" : "balade",
    busiestMonth: full ? 4 : null,
    bestStreakWeeks: full ? 11 : 1,
    shows: full ? 4 : 0,
    showResults: full ? ["2e", "5e", "1er"] : [],
    care: full ? 17 : 1,
    memories: full ? 38 : 2,
    photos: full ? 21 : 0,
  };
  const photo = full ? { uri: Image.resolveAssetSource(require("../../assets/wrapped/cover.jpg")).uri, fromJournal: true } : null;
  return {
    name: "Ulysse",
    review,
    slides: wrappedSlides({
      review,
      previous: full ? { ...review, year: year - 1, sessions: 118, hours: 104 } : null,
      photo,
      budget: full
        ? {
            total: 6240,
            top: [
              { category: "pension", amount: 4200 },
              { category: "marechal", amount: 720 },
              { category: "veto", amount: 540 },
            ],
          }
        : null,
    }),
  };
}
