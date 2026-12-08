import type { HorseMood, NeoCoat } from "@/horses/livingHorse";

/**
 * Illustrations « néo » (décision du 2026-11-30), lues dans l'index généré
 * par tools/neo-art/import.sh. Un seul dessin par robe (décision du
 * 2026-12-08) : la pose de la robe passe avant toute pose d'humeur, pour que
 * toutes les robes se ressemblent ; l'humeur se dit par l'animation
 * (WeekHorsePortrait), pas par un autre dessin. Ordre : la pose de la robe,
 * l'humeur dans la robe (lot sans pose), la pose du bai, l'humeur du bai.
 */
export function neoArtKey(available: ReadonlySet<string>, mood: HorseMood, coat: NeoCoat): string | null {
  for (const key of [`pose_${coat}`, `${mood}_${coat}`, "pose_bai", `${mood}_bai`]) {
    if (available.has(key)) return key;
  }
  return null;
}

