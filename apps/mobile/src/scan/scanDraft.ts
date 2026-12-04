import { LANG, t } from "@/i18n";

/**
 * Brouillon renvoyé par le scan IA (cf. apps/api lib/scan) et sa conversion
 * en valeurs des formulaires existants de soin et de dépense, que
 * l'utilisateur vérifie avant d'enregistrer. Logique pure, testée.
 */
export type ScanDraft = {
  kind: "invoice" | "prescription" | "vaccination_record" | "receipt" | "other" | "unreadable";
  date: string | null;
  careType: "veto" | "osteo" | "masseur" | "marechal" | "dentiste" | "vaccination" | "vermifuge" | "traitement" | null;
  professional: string | null;
  amountEur: number | null;
  expenseCategory:
    | "veto"
    | "marechal"
    | "dentiste"
    | "osteo"
    | "concours"
    | "pension"
    | "alimentation"
    | "complements"
    | "materiel"
    | "transport"
    | "coaching"
    | "autre"
    | null;
  nextDueDate: string | null;
  title: string | null;
  notes: string | null;
};

type ExpenseCategory = NonNullable<ScanDraft["expenseCategory"]>;

/** Catégorie de dépense d'un soin, quand le document n'en dit rien. */
const CARE_TO_EXPENSE: Record<NonNullable<ScanDraft["careType"]>, ExpenseCategory> = {
  veto: "veto",
  vaccination: "veto",
  vermifuge: "veto",
  traitement: "veto",
  marechal: "marechal",
  dentiste: "dentiste",
  osteo: "osteo",
  masseur: "osteo",
};

function day(s: string | null): Date | null {
  if (!s) return null;
  const [y, m, d] = s.split("-").map(Number);
  return y && m && d ? new Date(y, m - 1, d) : null;
}

const pad = (n: number) => String(n).padStart(2, "0");
const shortDate = (d: Date) => (LANG === "fr" ? `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}` : `${pad(d.getMonth() + 1)}/${pad(d.getDate())}/${d.getFullYear()}`);
const money = (n: number) => (LANG === "fr" ? String(n).replace(".", ",") : String(n));

export function scanDraftToForms(d: ScanDraft) {
  const date = day(d.date);
  const appointment = d.careType
    ? {
        type: d.careType,
        title: d.title ?? "",
        date,
        professional: d.professional ?? "",
        cost: d.amountEur !== null ? money(d.amountEur) : "",
        nextDueDate: day(d.nextDueDate),
      }
    : null;
  const expense =
    d.amountEur !== null
      ? {
          category: d.expenseCategory ?? (d.careType ? CARE_TO_EXPENSE[d.careType] : "autre"),
          amount: money(d.amountEur),
          date,
          notes: [d.title, d.professional].filter(Boolean).join(" · "),
        }
      : null;
  return { appointment, expense };
}

/** « Ferrure 4 pieds · 95 € · 28/11/2026 · prochaine échéance le 09/01/2027 ». */
export function scanSummary(d: ScanDraft): string {
  const date = day(d.date);
  const due = day(d.nextDueDate);
  return [
    d.title ?? d.professional,
    d.amountEur !== null ? `${money(d.amountEur)} €` : null,
    date ? shortDate(date) : null,
    due ? t("prochaine échéance le {date}", { date: shortDate(due) }) : null,
  ]
    .filter(Boolean)
    .join(" · ");
}
