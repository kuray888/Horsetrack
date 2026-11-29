import { useEffect, useState } from "react";
import { readJson, writeJson } from "@/lib/localStore";
import { LOOKUP_URL, ratingFromLookup, type StoreRating } from "@/lib/storeRatingLogic";

export { formatRating, type StoreRating } from "@/lib/storeRatingLogic";

/** Note de l'App Store pour l'interface (règles dans storeRatingLogic.ts),
 * mise en cache 24 h sur l'appareil. */
const CACHE_KEY = "store_rating_v1";
const CACHE_MS = 24 * 3600 * 1000;

type Cached = { at: number; rating: StoreRating | null };

/** Note à afficher, ou null (chargement, hors ligne, note trop faible). */
export function useStoreRating(): StoreRating | null {
  const [rating, setRating] = useState<StoreRating | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const cached = await readJson<Cached | null>(CACHE_KEY, null);
      if (cached && !cancelled) setRating(cached.rating);
      if (cached && Date.now() - cached.at < CACHE_MS) return;
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 8000);
        const res = await fetch(LOOKUP_URL, { signal: controller.signal });
        clearTimeout(timer);
        if (!res.ok) return;
        const next = ratingFromLookup(await res.json());
        await writeJson(CACHE_KEY, { at: Date.now(), rating: next } satisfies Cached);
        if (!cancelled) setRating(next);
      } catch {
        // Hors ligne : on garde le cache (ou rien).
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return rating;
}
