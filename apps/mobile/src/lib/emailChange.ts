/**
 * Changer d'adresse e-mail (1.4.0, Profil > Compte) : seule façon de
 * corriger une adresse dont on n'a plus l'usage — sans lui, une faute de
 * frappe ou une boîte abandonnée envoyait pour toujours les rappels et la
 * réinitialisation du mot de passe ailleurs. Logique pure, testée
 * (emailChange.test.ts) ; l'envoi est dans app/change-email-modal.tsx.
 */
export type EmailChangeProblem = "empty" | "invalid" | "same";

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function emailChangeProblem(current: string | null, next: string): EmailChangeProblem | null {
  const n = normalizeEmail(next);
  if (!n) return "empty";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(n)) return "invalid";
  if (current && normalizeEmail(current) === n) return "same";
  return null;
}
