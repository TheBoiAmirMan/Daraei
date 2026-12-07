import type { State, Income } from "./model";

export const receivedIncome = (rows: Income[]) =>
  rows.filter((r) => r.status === "received").reduce((n, r) => n + r.amount, 0);
export const previousMonth = (key: string) => {
  const [y, m] = key.split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
};
export function monthlyMetrics(s: State, key: string) {
  const m = s.months.find((m) => m.month === key && m.status === "final");
  const p = s.months.find(
    (m) => m.month === previousMonth(key) && m.status === "final",
  );
  const sum = (id: string) =>
    s.snapshots
      .filter((r) => r.monthId === id)
      .reduce((n, r) => n + r.balance, 0);
  const incomes = s.incomes.filter((r) => r.month === key);
  const income = receivedIncome(incomes),
    salary = receivedIncome(incomes.filter((r) => r.type === "salary"));
  const closing = m ? sum(m.id) : null;
  // A new/removed account changes the managed boundary: require explicit adjustment.
  const opening = p ? sum(p.id) : null;
  const adjustments = m
    ? s.adjustments
        .filter((r) => r.monthId === m.id)
        .reduce((n, r) => n + r.amount, 0)
    : 0;
  const expenses =
    opening !== null && closing !== null
      ? opening + income + adjustments - closing
      : null;
  const savings = expenses === null ? null : income - expenses;
  return {
    month: key,
    income,
    hasIncomeData: Boolean(m) || incomes.some((i) => i.status === "received"),
    salary,
    other: income - salary,
    opening,
    closing,
    adjustments,
    change: opening !== null && closing !== null ? closing - opening : null,
    expenses,
    savings,
    rate: income > 0 && savings !== null ? (savings / income) * 100 : null,
  };
}
export function purchasingPower(s: State) {
  const total = s.accounts.reduce((n, a) => n + a.balance, 0);
  const spendable = s.accounts
    .filter((a) => a.active && a.liquid && a.spendable)
    .reduce((n, a) => n + a.balance, 0);
  const raw = spendable - s.settings.reserve - s.settings.commitments;
  return {
    total,
    spendable,
    available: Math.max(0, raw),
    shortfall: Math.max(0, -raw),
    raw,
  };
}
export function netWorth(s: State) {
  return (
    s.accounts.reduce((n, a) => n + a.balance, 0) +
    s.debts
      .filter((d) => !d.includedInAssets)
      .reduce(
        (n, d) => n + (d.type === "receivable" ? d.remaining : -d.remaining),
        0,
      )
  );
}
export function simulate(s: State, ids: string[]) {
  const b = purchasingPower(s),
    cost = s.wishes
      .filter((w) => ids.includes(w.id) && !w.purchased)
      .reduce((n, w) => n + w.price, 0);
  return {
    cost,
    remaining: b.total - cost,
    available: Math.max(0, b.raw - cost),
    shortfall: Math.max(0, cost - b.raw),
    reserveUsed: Math.min(
      s.settings.reserve,
      Math.max(0, cost - Math.max(0, b.raw)),
    ),
    percent: b.available > 0 ? (cost / b.available) * 100 : null,
  };
}
export function reportRows(s: State) {
  return s.months
    .filter((m) => m.status === "final")
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((m) => monthlyMetrics(s, m.month));
}
// Set total received salary/other while preserving individually entered incomes.
export function setMonthlyIncome(
  s: State,
  key: string,
  salary: number,
  other: number,
) {
  for (const [type, total] of [
    ["salary", salary],
    ["other", other],
  ] as const) {
    const individuals = s.incomes.filter(
      (r) =>
        r.month === key &&
        r.source === "individual" &&
        r.status === "received" &&
        (type === "salary" ? r.type === "salary" : r.type !== "salary"),
    );
    const amount = total - receivedIncome(individuals);
    if (amount < 0)
      throw new Error(
        "مجموع واردشده از درآمدهای مستقل ثبت‌شده کمتر است؛ ابتدا آن درآمدها را ویرایش کنید.",
      );
    const old = s.incomes.find(
      (r) => r.month === key && r.source === "monthly" && r.type === type,
    );
    s.incomes = s.incomes.filter(
      (r) => !(r.month === key && r.source === "monthly" && r.type === type),
    );
    if (amount > 0)
      s.incomes.push({
        id: old?.id ?? crypto.randomUUID(),
        title: type === "salary" ? "حقوق ثبت ماهانه" : "سایر درآمد ثبت ماهانه",
        amount,
        type,
        date: key.replace("-", "/") + "/01",
        month: key,
        status: "received",
        notes: "",
        source: "monthly",
      });
  }
}
