import { t } from "@/i18n";
import { ROSETTE_TIERS } from "@/progress/seasonRosette";

/**
 * Fête du flot gagné (décision du 2026-12-08) : chaque palier (bronze,
 * argent, or) de chaque saison se fête une fois par cheval, par la même
 * file que les badges (MilestoneWatcher, celebrateBadge). Clés au format des
 * badges : `${horseId}:flot-${année}-${trimestre}-${palier}`.
 */
export function flotKeys(horseId: string, season: { year: number; quarter: number }, tier: number): string[] {
  return Array.from({ length: Math.max(0, Math.min(tier, 3)) }, (_, i) => `${horseId}:flot-${season.year}-${season.quarter}-${i + 1}`);
}

export function isFlotKey(key: string): boolean {
  return key.split(":")[1]?.startsWith("flot-") ?? false;
}

const METAL = () => [t("de bronze"), t("d'argent"), t("d'or")];

/** « Recette a gagné son flot de bronze », et le palier suivant. */
export function flotWonText(name: string, tier: number): { title: string; next: string } {
  const i = Math.min(Math.max(tier, 1), 3) - 1;
  const title = t("{name} a gagné son flot {metal}", { name, metal: METAL()[i] });
  if (i >= 2) return { title, next: t("Le plus beau flot de la saison") };
  return { title, next: t("Prochain : le flot {metal}, à {n} semaines actives", { metal: METAL()[i + 1], n: ROSETTE_TIERS[i + 1] }) };
}
