import { formatDate } from "@/lib/dateFormat";
import { t } from "@/i18n";

/**
 * Avant un concours (1.4.0) : le vaccin contre la grippe noté dans le carnet
 * couvre-t-il la date ? Le règlement des compétitions de la FFE exige un
 * vaccin à jour ; l'app ne fait que comparer les dates notées, sans
 * interpréter les règles détaillées (primo-vaccination, délais) : le livret
 * fait foi. Pur, testé.
 */
export type VaccineCheck = { tone: "ok" | "warn"; text: string };

const YEAR_MS = 365 * 86_400_000;

export function competitionVaccineCheck(competition: Date, vaccinations: readonly Date[], now: Date): VaccineCheck | null {
  if (competition.getTime() < new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) return null;
  const before = vaccinations.filter((d) => d.getTime() <= competition.getTime()).sort((a, b) => b.getTime() - a.getTime());
  const last = before[0];
  if (!last) return { tone: "warn", text: t("Aucun vaccin noté : en concours, le vaccin contre la grippe doit être à jour. Vérifie son livret.") };
  if (competition.getTime() - last.getTime() > YEAR_MS) {
    return { tone: "warn", text: t("Dernier vaccin noté le {date}, plus d'un an avant le concours : vérifie qu'il est à jour.", { date: formatDate(last) }) };
  }
  return { tone: "ok", text: t("Vaccin noté le {date}. Vérifie dans son livret qu'il est bien à jour pour le concours.", { date: formatDate(last) }) };
}
