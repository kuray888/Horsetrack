import { telUrl, type Contact } from "@/extras/model";
import { t } from "@/i18n";

/**
 * Page Urgence (1.4.0, gratuite pour tous, sans connexion) : appeler son
 * vétérinaire (les contacts « veto » du carnet, gardés sur le téléphone) et
 * les signes qui doivent faire appeler tout de suite. Des informations
 * générales, jamais un traitement : le seul conseil est d'appeler. Pur, testé.
 */
export type EmergencyVet = { id: string; name: string; tel: string };

export function emergencyVets(contacts: readonly Contact[]): EmergencyVet[] {
  return contacts
    .filter((c) => c.role === "veto")
    .map((c) => ({ id: c.id, name: c.name, tel: telUrl(c.phone) }))
    .filter((v): v is EmergencyVet => !!v.tel);
}

/** Repères d'un cheval adulte au repos (IFCE). */
export const VITAL_RANGES = {
  temperature: { min: 37.5, max: 38.5 },
  pulse: { min: 28, max: 44 },
} as const;

/** `icon` : pictogramme MaterialCommunityIcons de la carte du signe. */
export const EMERGENCY_SIGNS: readonly { title: string; description: string; icon: string }[] = [
  { icon: "stomach", title: t("Coliques"), description: t("Il gratte le sol, se regarde le flanc, se couche et se roule, ne mange plus ou ne fait plus de crottins.") },
  { icon: "horseshoe", title: t("Fourbure"), description: t("Il refuse d'avancer, se campe en reportant son poids vers l'arrière, ses pieds sont chauds.") },
  { icon: "shoe-print", title: t("Boiterie forte"), description: t("Il ne pose plus un pied, ou presque plus, même au pas.") },
  { icon: "water-alert", title: t("Plaie profonde ou qui saigne"), description: t("Une plaie qui saigne beaucoup, qui laisse voir les tissus, ou un objet planté.") },
  { icon: "bone", title: t("Plaie près d'une articulation"), description: t("Même petite : une plaie sur une articulation ou un tendon peut toucher une zone fragile.") },
  { icon: "eye-outline", title: t("Œil fermé ou douloureux"), description: t("Un œil fermé, qui coule, qui est trouble, ou que ton cheval frotte.") },
  { icon: "thermometer", title: t("Fièvre"), description: t("Plus de 38,5 °C au repos, surtout avec un cheval abattu qui ne mange pas.") },
  { icon: "lungs", title: t("Respiration difficile"), description: t("Il respire vite ou fort au repos, tousse sans arrêt, ou de la nourriture ressort par les naseaux.") },
  { icon: "bed-outline", title: t("Couché, il ne se relève pas"), description: t("Il reste couché, titube, tient mal debout ou semble désorienté.") },
];

/** Contact choisi dans le carnet de l'iPhone → vétérinaire de l'app : un
 * nom lisible et le premier numéro appelable. Pur, testé. */
export function vetFromPicked(d: {
  fullName?: string | null;
  givenName?: string | null;
  familyName?: string | null;
  company?: string | null;
  phones?: { number?: string | null }[] | null;
}): { name: string; phone: string } | null {
  const phone = (d.phones ?? []).map((p) => (p.number ?? "").trim()).find((n) => telUrl(n));
  if (!phone) return null;
  const name = d.fullName?.trim() || [d.givenName, d.familyName].filter(Boolean).join(" ").trim() || d.company?.trim() || t("Mon vétérinaire");
  return { name, phone };
}
