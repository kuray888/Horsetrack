/**
 * « Comment as-tu connu Horsetrack ? » (1.4.0) : un toucher, facultatif, sur
 * l'écran « Voici le suivi de … » (result.tsx). Dit quelle chaîne (vidéos
 * TikTok, Instagram, bouche-à-oreille…) amène les inscrits, ce qu'aucun
 * autre chiffre ne mesure. Jamais de texte libre (pas de donnée personnelle).
 * Identifiants stables : ne jamais en renommer un.
 */
import { t } from "@/i18n";

export type AcquisitionSource =
  | "tiktok"
  | "instagram"
  | "facebook"
  | "youtube"
  | "word_of_mouth"
  | "stable"
  | "app_store"
  | "google"
  | "other";

export const ACQUISITION_SOURCES: readonly { id: AcquisitionSource; label: string }[] = [
  { id: "tiktok", label: t("TikTok") },
  { id: "instagram", label: t("Instagram") },
  { id: "facebook", label: t("Facebook") },
  { id: "youtube", label: t("YouTube") },
  { id: "word_of_mouth", label: t("Un ami") },
  { id: "stable", label: t("Mon écurie, mon coach") },
  { id: "app_store", label: t("En cherchant une app") },
  { id: "google", label: t("Google") },
  { id: "other", label: t("Autre") },
];

/** Propriétés de `acquisition_source_chosen` : la source, aussi posée sur la
 * personne PostHog (`$set`) pour comparer conversion et rétention par source. */
export function acquisitionEventProps(source: AcquisitionSource) {
  return { source, $set: { acquisition_source: source } };
}
