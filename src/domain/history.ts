import type { State } from "./model";
import { reportRows } from "./finance";
import { jalaliMonthDays } from "../lib/jalali";
import { currentMonth } from "../lib/format";
export type HistoryPoint = {
  id: string;
  date: string;
  period: "monthly" | "annual";
  source: "summary" | "detailed";
  assets: number;
  income: number | null;
  expenses: number | null;
  liabilities: number | null;
  receivables: number | null;
};
export const yearOf = (date: string) => date.slice(0, 4);
export function financialYears(s: State) {
  return [
    ...new Set([
      currentMonth().slice(0, 4),
      ...s.settings.financialYears.map(String),
      ...s.months.map((r) => r.month.slice(0, 4)),
      ...s.incomes.map((r) => r.month.slice(0, 4)),
      ...s.history.map((r) => String(r.year)),
    ]),
  ]
    .sort()
    .reverse();
}
export function detailedHistory(s: State): HistoryPoint[] {
  return reportRows(s).map((r) => {
    const [y, m] = r.month.split("-").map(Number);
    return {
      id: r.month,
      date: r.month.replace("-", "/") + "/" + jalaliMonthDays(y, m),
      source: "detailed",
      period: "monthly",
      assets: r.closing!,
      income: r.hasIncomeData ? r.income : null,
      expenses: r.expenses,
      liabilities: null,
      receivables: null,
    };
  });
}
export function financialHistory(s: State, year = "all"): HistoryPoint[] {
  // Summary values are always Toman. Never combine unlike currencies.
  const detailed = s.settings.currency === "IRT" ? detailedHistory(s) : [];
  const dates = new Set(detailed.map((p) => p.date));
  return [
    ...detailed,
    ...s.history
      .filter((r) => !dates.has(r.date))
      .map((r) => ({
        ...r,
        source: "summary" as const,
      })),
  ]
    .filter((r) => year === "all" || yearOf(r.date) === year)
    .sort((a, b) => a.date.localeCompare(b.date));
}
export function annualHistory(s: State) {
  const rows = financialHistory(s);
  const years = [...new Set(rows.map((r) => yearOf(r.date)))].sort();
  return years
    .map((year) => {
      // Balances are points in time, not flows. Use the latest snapshot once.
      const latest = rows.filter((r) => yearOf(r.date) === year).at(-1)!;
      return { year, latest };
    })
    .map((r, i, all) => ({
      ...r,
      change:
        i === 0 || Number(r.year) !== Number(all[i - 1].year) + 1
          ? null
          : r.latest.assets - all[i - 1].latest.assets,
    }));
}
export function historyConflict(s: State, date: string) {
  return (
    s.settings.currency === "IRT" &&
    detailedHistory(s).some((r) => r.date === date)
  );
}
