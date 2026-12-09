import { describe, expect, it } from "vitest";
import { expenseTotals } from "./totals";

describe("totaux des dépenses joints à la question", () => {
  const records = {
    today: "2026-10-28",
    expensesByMonth: [
      { month: "2025-11", category: "marechal", total: 80, count: 1 },
      { month: "2026-04", category: "marechal", total: 90, count: 1 },
      { month: "2026-05", category: "marechal", total: 90, count: 1 },
      { month: "2026-07", category: "marechal", total: 95, count: 1 },
      { month: "2026-09", category: "veto", total: 120.5, count: 1 },
    ],
  };

  it("additionne par catégorie, sur l'année et sur 12 mois", () => {
    const t = expenseTotals(records);
    expect(t.thisYear.byCategory.marechal).toBe(275);
    expect(t.thisYear.all).toBe(395.5);
    expect(t.last12Months.from).toBe("2025-11");
    expect(t.last12Months.byCategory.marechal).toBe(355);
  });

  it("ignore des données malformées sans planter", () => {
    expect(expenseTotals(null).thisYear.all).toBe(0);
    expect(expenseTotals({ expensesByMonth: [{ month: "x", category: 1, total: "a" }] }).thisYear.all).toBe(0);
  });
});
