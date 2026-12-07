import {
  emptyState,
  type Account,
  type State,
  type Income,
} from "../src/domain/model";
export const account = (id = "bank", balance = 70_000_000): Account => ({
  id,
  name: "حساب اصلی",
  type: "bank",
  balance,
  color: "#14b8a6",
  icon: "bank",
  notes: "",
  liquid: true,
  spendable: true,
  active: true,
  updatedAt: "2026-12-05T12:00:00.000Z",
});
export const income = (
  amount = 25_000_000,
  type: Income["type"] = "salary",
): Income => ({
  id: "i-" + type,
  title: "درآمد",
  amount,
  type,
  date: "1405/09/01",
  month: "1405-09",
  status: "received",
  source: "individual",
  notes: "",
});
export function fixture(): State {
  const s = emptyState();
  s.accounts = [account("bank", 85_000_000)];
  s.months = [
    {
      id: "m8",
      month: "1405-08",
      status: "final",
      notes: "",
      updatedAt: "2026-12-05T12:00:00.000Z",
    },
    {
      id: "m9",
      month: "1405-09",
      status: "final",
      notes: "",
      updatedAt: "2026-12-05T12:00:00.000Z",
    },
  ];
  s.snapshots = [
    { id: "s8", monthId: "m8", accountId: "bank", balance: 70_000_000 },
    { id: "s9", monthId: "m9", accountId: "bank", balance: 85_000_000 },
  ];
  s.incomes = [income(), income(5_000_000, "project")];
  return s;
}
