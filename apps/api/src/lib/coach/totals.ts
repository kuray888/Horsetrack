/**
 * Totaux des dépenses calculés par le serveur à partir de
 * records.expensesByMonth, joints à la question : le modèle ne fait plus
 * d'addition (il avait écrit 375 € pour 90 + 90 + 95). Pur, testé.
 */
type Row = { month: string; category: string; total: number };

function rows(records: unknown): Row[] {
  const list = (records as { expensesByMonth?: unknown } | null)?.expensesByMonth;
  if (!Array.isArray(list)) return [];
  return list.filter(
    (r): r is Row =>
      !!r && typeof r.month === "string" && /^\d{4}-\d{2}$/.test(r.month) && typeof r.category === "string" && typeof r.total === "number" && Number.isFinite(r.total)
  );
}

const round = (n: number) => Math.round(n * 100) / 100;

function sum(list: Row[]) {
  const byCategory: Record<string, number> = {};
  for (const r of list) byCategory[r.category] = round((byCategory[r.category] ?? 0) + r.total);
  return { byCategory, all: round(list.reduce((n, r) => n + r.total, 0)) };
}

export function expenseTotals(records: unknown) {
  const today = (records as { today?: unknown } | null)?.today;
  const now = typeof today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(today) ? today : new Date().toISOString().slice(0, 10);
  const year = now.slice(0, 4);
  const [y, m] = [Number(now.slice(0, 4)), Number(now.slice(5, 7))];
  const from = `${m === 12 ? y : y - 1}-${String(m === 12 ? 1 : m + 1).padStart(2, "0")}`;
  const all = rows(records);
  return {
    thisYear: { year, ...sum(all.filter((r) => r.month.startsWith(year))) },
    last12Months: { from, ...sum(all.filter((r) => r.month >= from && r.month <= now.slice(0, 7))) },
  };
}
