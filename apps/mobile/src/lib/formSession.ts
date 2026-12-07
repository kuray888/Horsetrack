/**
 * Mesure des formulaires en feuille (FormSheet) : ouverture, enregistrement,
 * abandon. Le formulaire signale son enregistrement réussi par
 * `markFormSaved()` ; à la fermeture de la feuille, la session dit si elle
 * s'est terminée par un enregistrement ou un abandon. Logique pure, testée.
 */
export type FormOutcome = "completed" | "abandoned";

let open: { kind: string; openedAt: number; saved: boolean } | null = null;

export function startFormSession(kind: string, now = Date.now()): void {
  open = { kind, openedAt: now, saved: false };
}

/** Appelé par chaque formulaire après un enregistrement réussi. */
export function markFormSaved(): void {
  if (open) open.saved = true;
}

/** Ferme la session en cours ; `null` si aucune n'était ouverte. */
export function endFormSession(now = Date.now()): { kind: string; outcome: FormOutcome; seconds: number } | null {
  if (!open) return null;
  const s = open;
  open = null;
  return { kind: s.kind, outcome: s.saved ? "completed" : "abandoned", seconds: Math.max(0, Math.round((now - s.openedAt) / 1000)) };
}

/** Type mesuré d'une feuille ouverte ; rien pour une modification (seules les
 * créations comptent dans l'abandon par formulaire). */
export function sheetKind(o: {
  session?: boolean;
  appointment?: boolean;
  expense?: boolean;
  journal?: boolean;
  editing: boolean;
}): string | undefined {
  if (o.editing) return undefined;
  if (o.session) return "seance";
  if (o.appointment) return "rendez_vous";
  if (o.expense) return "depense";
  if (o.journal) return "journal";
  return undefined;
}

/** Écran où s'ouvre la feuille, pour `create_*` : segments de la route
 * expo-router sans les groupes (`(tabs)`) ; les paramètres restent sous leur
 * nom (`[id]`), jamais leur valeur. */
export function formScreen(segments: readonly string[]): string {
  const path = segments.filter((s) => !(s.startsWith("(") && s.endsWith(")"))).join("/");
  return path || "unknown";
}
