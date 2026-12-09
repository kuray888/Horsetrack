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

export function cachedSuggestionUsable(result: unknown, lang: CoachLang): boolean {
  const stored = (result as { lang?: unknown } | null)?.lang;
  return stored === undefined || stored === lang;
}

/** Un résumé terminé dans une autre langue que celle de l'app se refait (il
 * compte déjà dans le quota du mois : la ligne existe). */
export function summaryNeedsTranslation(existing: { status: string; lang: string }, lang: CoachLang): boolean {
  return existing.status === "DONE" && existing.lang !== lang;
}
