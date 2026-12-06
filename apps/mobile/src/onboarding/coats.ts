import { neoCoatArt, type NeoCoat } from "@/horses/livingHorse";
import { t } from "@/i18n";

/**
 * Robes proposées à l'onboarding (écran « la robe », 1.4.0) : les 12 que le
 * cheval vivant sait dessiner. La valeur est le texte enregistré dans le champ
 * libre `coat` du cheval, relu ensuite par `neoCoatArt`.
 */
export const ONBOARDING_COATS: { value: string; label: string }[] = [
  { value: "Bai", label: t("Bai") },
  { value: "Bai brun", label: t("Bai brun") },
  { value: "Alezan", label: t("Alezan") },
  { value: "Alezan crins lavés", label: t("Alezan crins lavés") },
  { value: "Gris", label: t("Gris") },
  { value: "Gris pommelé", label: t("Gris pommelé") },
  { value: "Noir", label: t("Noir") },
  { value: "Isabelle", label: t("Isabelle") },
  { value: "Palomino", label: t("Palomino") },
  { value: "Pie", label: t("Pie") },
  { value: "Appaloosa", label: t("Appaloosa") },
  { value: "Rouan", label: t("Rouan") },
];

/** Dessin montré pour une robe ; bai tant que rien n'est choisi. */
export function onboardingCoatArt(coat: string | null): NeoCoat {
  return neoCoatArt(coat);
}
