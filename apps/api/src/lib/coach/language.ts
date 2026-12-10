/**
 * Langue des réponses gardées en cache par le coach.
 *
 * L'idée de séance (une par compte, cheval et jour) et le résumé du mois sont
 * gardés en base et relus tels quels. Sans tenir compte de la langue, une app
 * passée en anglais affichait le texte français déjà en cache — et inversement
 * (cf. audit du 2026-11-11). Un résultat sans langue enregistrée (écrit avant
 * ce correctif) est servi tel quel : on ne sait pas, on ne régénère pas.
 */
/** Langues de l'app (1.4.0). */
export const COACH_LANGS = ["fr", "en", "es", "de", "it", "nl", "pl", "pt", "sv"] as const;
export type CoachLang = (typeof COACH_LANGS)[number];

/** Nom de la langue, en anglais, pour la consigne au modèle. */
export const LANG_NAMES: Record<CoachLang, string> = {
  fr: "French",
  en: "English",
  es: "Spanish",
  de: "German",
  it: "Italian",
  nl: "Dutch",
  pl: "Polish",
  pt: "Portuguese (European)",
  sv: "Swedish",
};

/** Refontes de l'idée du jour pour changer de langue : au-delà, l'ancienne est
 * relue. Sans cette borne, alterner la langue relançait Claude à chaque requête
 * (la ligne existe déjà, donc le quota du jour ne comptait rien). */
export const MAX_SUGGESTION_REGENERATIONS = 2;

export function cachedSuggestionUsable(result: unknown, lang: CoachLang): boolean {
  const stored = result as { lang?: unknown; regenerations?: unknown } | null;
  if (stored?.lang === undefined || stored.lang === lang) return true;
  const regenerations = typeof stored.regenerations === "number" ? stored.regenerations : 0;
  return regenerations >= MAX_SUGGESTION_REGENERATIONS;
}

/** Un résumé terminé dans une autre langue que celle de l'app se refait (il
 * compte déjà dans le quota du mois : la ligne existe). */
export function summaryNeedsTranslation(existing: { status: string; lang: string }, lang: CoachLang): boolean {
  return existing.status === "DONE" && existing.lang !== lang;
}
