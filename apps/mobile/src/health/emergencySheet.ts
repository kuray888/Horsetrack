import { VITAL_RANGES } from "@/health/emergency";
import { t } from "@/i18n";

/**
 * Fiche d'urgence d'un cheval (1.4.0), partagée en texte depuis la page
 * Urgence : pour la demi-pension, le voisin de box ou l'écurie. Gratuite,
 * sans connexion ; seulement ce qui est renseigné. Pur, testé.
 */
type SheetHorse = { name: string; sex: "MARE" | "GELDING" | "STALLION" | null; birthYear: number | null; coat: string | null; breed: string | null; healthConditions: string[] };
type SheetIdentity = { sire: string; ueln: string; microchip: string; insurer: string; insurancePolicy: string; stable: string };

const SEX = { MARE: () => t("jument"), GELDING: () => t("hongre"), STALLION: () => t("entier") } as const;
const comma = (n: number) => String(n).replace(".", ",");

export function emergencySheetText(input: {
  horse: SheetHorse;
  identity: SheetIdentity | null;
  feedingNotes: string;
  vet: { name: string; phone: string } | null;
  now: Date;
}): string {
  const { horse, identity, vet } = input;
  const line = (label: string, value: string | null | undefined) => (value && value.trim() ? `${label} : ${value.trim()}` : null);
  const age = horse.birthYear ? t("{n} ans", { n: input.now.getFullYear() - horse.birthYear }) : null;
  const who = [horse.sex ? SEX[horse.sex]() : null, age, horse.coat, horse.breed].filter(Boolean).join(", ");
  const lines = [
    t("Fiche d'urgence : {name}", { name: horse.name }),
    who || null,
    "",
    vet ? line(t("Vétérinaire"), `${vet.name}, ${vet.phone}`) : null,
    t("Personne blessée : 112"),
    identity ? line(t("Transpondeur"), identity.microchip) : null,
    identity ? line(t("SIRE"), identity.sire) : null,
    identity ? line(t("UELN"), identity.ueln) : null,
    identity ? line(t("Assurance"), [identity.insurer, identity.insurancePolicy].filter(Boolean).join(", ")) : null,
    identity ? line(t("Écurie"), identity.stable) : null,
    line(t("À savoir"), [...horse.healthConditions, input.feedingNotes].filter((s) => s && s.trim()).join(" ; ")),
    "",
    t("Repères au repos : {tmin} à {tmax} °C, pouls {pmin} à {pmax} par minute.", {
      tmin: comma(VITAL_RANGES.temperature.min),
      tmax: comma(VITAL_RANGES.temperature.max),
      pmin: VITAL_RANGES.pulse.min,
      pmax: VITAL_RANGES.pulse.max,
    }),
    t("En cas de doute, appelle le vétérinaire. Fiche envoyée depuis Horsetrack."),
  ];
  return lines.filter((l) => l !== null).join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
