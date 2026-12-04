import { describe, expect, it, vi } from "vitest";

vi.mock("@/i18n", () => ({
  LANG: "fr",
  t: (s: string, v: Record<string, unknown> = {}) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k])),
}));

import { scanDraftToForms, scanSummary, type ScanDraft } from "./scanDraft";

const draft: ScanDraft = {
  kind: "invoice",
  date: "2026-11-28",
  careType: "marechal",
  professional: "Maréchalerie Dupont",
  amountEur: 95.5,
  expenseCategory: "marechal",
  nextDueDate: "2027-01-09",
  title: "Ferrure 4 pieds",
  notes: null,
};

describe("brouillon du scan vers les formulaires", () => {
  it("prépare le soin et la dépense, montants au format local", () => {
    const f = scanDraftToForms(draft);
    expect(f.appointment).toEqual({
      type: "marechal",
      title: "Ferrure 4 pieds",
      date: new Date(2026, 10, 28),
      professional: "Maréchalerie Dupont",
      cost: "95,5",
      nextDueDate: new Date(2027, 0, 9),
    });
    expect(f.expense).toEqual({ category: "marechal", amount: "95,5", date: new Date(2026, 10, 28), notes: "Ferrure 4 pieds · Maréchalerie Dupont" });
  });

  it("pas de soin sans type de soin, pas de dépense sans montant", () => {
    expect(scanDraftToForms({ ...draft, careType: null }).appointment).toBeNull();
    expect(scanDraftToForms({ ...draft, amountEur: null }).expense).toBeNull();
  });

  it("catégorie de dépense tirée du soin quand le document n'en dit rien", () => {
    expect(scanDraftToForms({ ...draft, expenseCategory: null, careType: "vaccination" }).expense?.category).toBe("veto");
    expect(scanDraftToForms({ ...draft, expenseCategory: null, careType: null }).expense?.category).toBe("autre");
  });

  it("résume ce qui a été lu en une ligne", () => {
    expect(scanSummary(draft)).toBe("Ferrure 4 pieds · 95,5 € · 28/11/2026 · prochaine échéance le 09/01/2027");
    expect(scanSummary({ ...draft, title: null, amountEur: null, nextDueDate: null, date: null })).toBe("Maréchalerie Dupont");
  });
});
