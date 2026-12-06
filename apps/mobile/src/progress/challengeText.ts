import { t } from "@/i18n";
import type { MonthChallenge } from "@/progress/monthChallenge";

/** Palier du défi : bronze 4 jours, argent 8, or 12 (cf. monthChallenge.ts). */
export function challengeTierName(tier: number): string {
  return [t("bronze"), t("argent"), t("or")][tier] ?? t("or");
}

/** Ce qu'il reste pour le palier suivant ; jamais un échec. */
export function challengeNext(c: MonthChallenge): string {
  if (c.done) return t("or atteint, {n} jours actifs", { n: c.count });
  if (c.remaining === 1) return t("plus qu'un jour pour le palier {tier}", { tier: challengeTierName(c.tier) });
  return t("plus que {n} jours pour le palier {tier}", { n: c.remaining, tier: challengeTierName(c.tier) });
}

/** Ligne du défi sur l'Accueil et pour VoiceOver. */
export function challengeLine(c: MonthChallenge): string {
  return t("Défi du mois : {next}", { next: challengeNext(c) });
}
