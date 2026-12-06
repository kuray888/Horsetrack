import { t } from "@/i18n";

/** Textes de la rosette de la saison (cf. progress/seasonRosette.ts). */
export function seasonTitle(quarter: number, year: number): string {
  if (quarter === 1) return t("Rosette de l'hiver {year}", { year });
  if (quarter === 2) return t("Rosette du printemps {year}", { year });
  if (quarter === 3) return t("Rosette de l'été {year}", { year });
  return t("Rosette de l'automne {year}", { year });
}

/** « Été 2026 », pour la vitrine. */
export function seasonShort(quarter: number, year: number): string {
  const name = [t("Hiver"), t("Printemps"), t("Été"), t("Automne")][Math.min(Math.max(quarter, 1), 4) - 1];
  return `${name} ${year}`;
}

const TIER_NAMES = () => [t("le bronze"), t("l'argent"), t("l'or")];

/** « la rosette de bronze / d'argent / d'or » : palier visé (0, 1, 2). */
export function rosetteTierOf(tier: number): string {
  return [t("de bronze"), t("d'argent"), t("d'or")][Math.min(Math.max(tier, 0), 2)];
}

export function rosetteProgressLine(ribbons: number, tier: number, nextTierAt: number | null): string {
  if (ribbons === 0) return t("Chaque semaine active ajoute un ruban");
  const count = ribbons === 1 ? t("1 ruban") : t("{n} rubans", { n: ribbons });
  if (nextTierAt === null) return t("{count} · rosette d'or", { count });
  const left = nextTierAt - ribbons;
  const tierName = TIER_NAMES()[tier];
  return left === 1
    ? t("{count} · plus qu'un pour {tier}", { count, tier: tierName })
    : t("{count} · plus que {n} pour {tier}", { count, n: left, tier: tierName });
}

/** « 14 soins · 9 souvenirs · 32 photos » : ce que le carnet a accumulé. */
export function carnetLine(c: { care: number; memories: number; photos: number }): string | null {
  const parts = [
    c.care ? (c.care === 1 ? t("1 soin") : t("{n} soins", { n: c.care })) : null,
    c.memories ? (c.memories === 1 ? t("1 souvenir") : t("{n} souvenirs", { n: c.memories })) : null,
    c.photos ? (c.photos === 1 ? t("1 photo") : t("{n} photos", { n: c.photos })) : null,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}
