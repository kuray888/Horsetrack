/** Ce que Gin lit à voix haute sur un écran d'onboarding (bouton son, éteint
 * par défaut) : sa réaction, puis la question. Pur, testé. */
export function spokenLine(reaction: string | null | undefined, title: string): string {
  return [reaction, title]
    .map((s) => (s ?? "").replace(/[«»"]/g, "").replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ");
}
