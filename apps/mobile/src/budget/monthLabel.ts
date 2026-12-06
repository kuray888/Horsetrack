/** Libellés du mois dans l'historique mensuel du budget : abrégé à l'écran
 * (« Déc. 2026 » tient dans la colonne, « Décembre 2026 » s'y coupait au
 * milieu du mot), complet pour VoiceOver. */
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function budgetMonthLabels(d: Date, locale: string): { short: string; full: string } {
  return {
    short: cap(d.toLocaleDateString(locale, { month: "short", year: "numeric" })),
    full: cap(d.toLocaleDateString(locale, { month: "long", year: "numeric" })),
  };
}
