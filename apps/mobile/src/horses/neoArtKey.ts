import type { HorseMood, NeoCoat } from "@/horses/livingHorse";

/**
 * Illustrations « néo » (décision du 2026-11-30), lues dans l'index généré
 * par tools/neo-art/import.sh. Choix, du plus fidèle au plus général :
 * l'humeur dans la robe, la pose de la robe, l'humeur du bai, la pose du bai.
 * On peut donc livrer avec un lot incomplet.
 */
export function neoArtKey(available: ReadonlySet<string>, mood: HorseMood, coat: NeoCoat): string | null {
  for (const key of [`${mood}_${coat}`, `pose_${coat}`, `${mood}_bai`, "pose_bai"]) {
    if (available.has(key)) return key;
  }
  return null;
}

