import type { ScanDraft, ScanOutputT } from "./schemas";

/**
 * Revérifie la lecture du modèle avant de l'envoyer à l'app : dates réelles
 * et plausibles (2 ans en arrière, 3 ans en avant), échéance après le soin,
 * montant entre 0 et 50 000 €, textes bornés. Ce qui ne passe pas devient
 * null : l'utilisateur le saisira, rien n'est inventé.
 */
const DAY_MS = 86_400_000;

function parseDay(s: string | null): Date | null {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d ? date : null;
}

function text(s: string | null, max: number): string | null {
  const v = s?.trim().replace(/\s+/g, " ") ?? "";
  return v ? v.slice(0, max) : null;
}

export function toDraft(out: ScanOutputT, today: string): ScanDraft {
  const empty: ScanDraft = {
    kind: out.kind,
    date: null,
    careType: null,
    professional: null,
    amountEur: null,
    expenseCategory: null,
    nextDueDate: null,
    title: null,
    notes: null,
  };
  if (out.kind === "unreadable") return empty;
  const now = parseDay(today)?.getTime() ?? Date.now();
  const inRange = (d: Date | null) => !!d && d.getTime() >= now - 2 * 366 * DAY_MS && d.getTime() <= now + 3 * 366 * DAY_MS;
  const date = parseDay(out.date);
  const due = parseDay(out.next_due_date);
  const okDate = inRange(date) ? out.date : null;
  const okDue = inRange(due) && due!.getTime() > Math.max(date && okDate ? date.getTime() : 0, now - DAY_MS) ? out.next_due_date : null;
  const amount = out.amount_eur !== null && Number.isFinite(out.amount_eur) && out.amount_eur > 0 && out.amount_eur <= 50_000 ? Math.round(out.amount_eur * 100) / 100 : null;
  return {
    ...empty,
    date: okDate,
    careType: out.care_type,
    professional: text(out.professional, 80),
    amountEur: amount,
    expenseCategory: out.expense_category,
    nextDueDate: okDue,
    title: text(out.title, 60),
    notes: text(out.notes, 200),
  };
}
