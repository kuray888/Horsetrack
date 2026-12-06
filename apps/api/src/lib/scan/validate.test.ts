import { describe, expect, it } from "vitest";
import { toDraft } from "./validate";

const base = {
  kind: "invoice" as const,
  date: "2026-11-28",
  care_type: "marechal" as const,
  professional: "Maréchalerie Dupont",
  amount_eur: 95,
  expense_category: "marechal" as const,
  next_due_date: "2027-01-09",
  title: "Ferrure 4 pieds",
  notes: null,
};

describe("brouillon du scan", () => {
  it("recopie une lecture plausible", () => {
    expect(toDraft(base, "2026-12-04")).toEqual({
      kind: "invoice",
      date: "2026-11-28",
      careType: "marechal",
      professional: "Maréchalerie Dupont",
      amountEur: 95,
      expenseCategory: "marechal",
      nextDueDate: "2027-01-09",
      title: "Ferrure 4 pieds",
      notes: null,
    });
  });

  it("écarte les dates impossibles ou lointaines, et une échéance avant le soin", () => {
    const d = toDraft({ ...base, date: "2031-02-30", next_due_date: "2026-01-01" }, "2026-12-04");
    expect(d.date).toBeNull();
    expect(toDraft({ ...base, date: "2019-05-01" }, "2026-12-04").date).toBeNull();
    expect(toDraft({ ...base, next_due_date: "2026-11-01" }, "2026-12-04").nextDueDate).toBeNull();
  });

  it("écarte un montant négatif ou absurde, arrondit au centime", () => {
    expect(toDraft({ ...base, amount_eur: -3 }, "2026-12-04").amountEur).toBeNull();
    expect(toDraft({ ...base, amount_eur: 250000 }, "2026-12-04").amountEur).toBeNull();
    expect(toDraft({ ...base, amount_eur: 95.456 }, "2026-12-04").amountEur).toBe(95.46);
  });

  it("borne les textes et retire les blancs", () => {
    const d = toDraft({ ...base, title: "  " + "x".repeat(200), notes: "a".repeat(500), professional: "   " }, "2026-12-04");
    expect(d.title?.length).toBeLessThanOrEqual(60);
    expect(d.notes?.length).toBeLessThanOrEqual(200);
    expect(d.professional).toBeNull();
  });

  it("un document illisible ne propose rien", () => {
    expect(toDraft({ ...base, kind: "unreadable" }, "2026-12-04")).toEqual({
      kind: "unreadable",
      date: null,
      careType: null,
      professional: null,
      amountEur: null,
      expenseCategory: null,
      nextDueDate: null,
      title: null,
      notes: null,
    });
  });
});
